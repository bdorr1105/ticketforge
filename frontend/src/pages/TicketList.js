import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Chip,
  Button,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  InputAdornment,
  TableSortLabel,
  Pagination,
} from '@mui/material';
import { Add as AddIcon, Search as SearchIcon } from '@mui/icons-material';
import Layout from '../components/Layout';
import api from '../services/api';

const PAGE_SIZE_KEY = 'ticketListPageSize';

const STATUS_ORDER = { open: 1, in_progress: 2, pending: 3, resolved: 4, closed: 5 };
const PRIORITY_ORDER = { low: 1, medium: 2, high: 3, urgent: 4 };

// Column definitions: id, label, and how to get a sortable value from a ticket
const COLUMNS = [
  { id: 'ticket_number', label: 'Ticket #', value: (t) => Number(t.ticket_number) },
  { id: 'subject', label: 'Subject', value: (t) => t.subject?.toLowerCase() },
  { id: 'status', label: 'Status', value: (t) => STATUS_ORDER[t.status] },
  { id: 'priority', label: 'Priority', value: (t) => PRIORITY_ORDER[t.priority] },
  { id: 'customer', label: 'Customer', value: (t) => t.customer_username?.toLowerCase() },
  { id: 'assigned', label: 'Assigned To', value: (t) => t.assigned_username?.toLowerCase() },
  { id: 'created_at', label: 'Created', value: (t) => new Date(t.created_at).getTime() },
  { id: 'comments', label: 'Comments', value: (t) => Number(t.comment_count || 0) },
];

const STATUS_VALUES = ['open', 'in_progress', 'pending', 'resolved', 'closed'];

const loadPageSize = () => {
  const saved = localStorage.getItem(PAGE_SIZE_KEY);
  if (saved === 'all') return 'all';
  return ['10', '25', '50', '100'].includes(saved) ? Number(saved) : 10;
};

const TicketList = () => {
  const [tickets, setTickets] = useState([]);
  // Status filter lives in the URL (?status=open) so dashboard cards can link to a filtered list
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('status');
  const statusFilter = STATUS_VALUES.includes(statusParam) ? statusParam : 'all';
  const setStatusFilter = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('status');
    else next.set('status', value);
    setSearchParams(next, { replace: true });
  };
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');
  const [pageSize, setPageSize] = useState(loadPageSize);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  useEffect(() => {
    loadTickets();
  }, []);

  // Go back to the first page whenever the visible set or its order changes
  useEffect(() => {
    setPage(1);
  }, [statusFilter, priorityFilter, searchQuery, sortBy, sortDir]);

  const loadTickets = async () => {
    try {
      const response = await api.get('/tickets');
      setTickets(response.data);
    } catch (error) {
      console.error('Failed to load tickets:', error);
    }
  };

  const filteredTickets = useMemo(() => {
    let filtered = [...tickets];

    // Search filter - search by ticket number, subject, or customer name
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((t) => {
        const ticketNumber = t.ticket_number?.toString().toLowerCase() || '';
        const subject = t.subject?.toLowerCase() || '';
        const customerName = t.customer_username?.toLowerCase() || '';

        return ticketNumber.includes(query) ||
               subject.includes(query) ||
               customerName.includes(query);
      });
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((t) => t.status === statusFilter);
    }

    if (priorityFilter !== 'all') {
      filtered = filtered.filter((t) => t.priority === priorityFilter);
    }

    const column = COLUMNS.find((c) => c.id === sortBy);
    const dir = sortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      const va = column.value(a);
      const vb = column.value(b);
      // Empty values (e.g. Unassigned) always go to the bottom
      const aEmpty = va === undefined || va === null || va === '';
      const bEmpty = vb === undefined || vb === null || vb === '';
      if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return 0;
    });

    return filtered;
  }, [tickets, statusFilter, priorityFilter, searchQuery, sortBy, sortDir]);

  const pageCount =
    pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleTickets =
    pageSize === 'all'
      ? filteredTickets
      : filteredTickets.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (columnId) => {
    if (sortBy === columnId) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(columnId);
      setSortDir('asc');
    }
  };

  const handlePageSizeChange = (event) => {
    const value = event.target.value;
    setPageSize(value);
    setPage(1);
    localStorage.setItem(PAGE_SIZE_KEY, String(value));
  };

  const getStatusColor = (status) => {
    const colors = {
      open: 'error',
      in_progress: 'warning',
      pending: 'info',
      resolved: 'success',
      closed: 'default',
    };
    return colors[status] || 'default';
  };

  const getPriorityColor = (priority) => {
    const colors = {
      low: 'default',
      medium: 'info',
      high: 'warning',
      urgent: 'error',
    };
    return colors[priority] || 'default';
  };

  return (
    <Layout title="Tickets">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Tickets</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/tickets/new')}
        >
          New Ticket
        </Button>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search by ticket #, subject, or customer..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ flexGrow: 1, minWidth: 300 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />

        <FormControl sx={{ minWidth: 200 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} label="Status">
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="open">Open</MenuItem>
            <MenuItem value="in_progress">In Progress</MenuItem>
            <MenuItem value="pending">Pending</MenuItem>
            <MenuItem value="resolved">Resolved</MenuItem>
            <MenuItem value="closed">Closed</MenuItem>
          </Select>
        </FormControl>

        <FormControl sx={{ minWidth: 200 }}>
          <InputLabel>Priority</InputLabel>
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            label="Priority"
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="low">Low</MenuItem>
            <MenuItem value="medium">Medium</MenuItem>
            <MenuItem value="high">High</MenuItem>
            <MenuItem value="urgent">Urgent</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              {COLUMNS.map((column) => (
                <TableCell
                  key={column.id}
                  sortDirection={sortBy === column.id ? sortDir : false}
                >
                  <TableSortLabel
                    active={sortBy === column.id}
                    direction={sortBy === column.id ? sortDir : 'asc'}
                    onClick={() => handleSort(column.id)}
                  >
                    {column.label}
                  </TableSortLabel>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredTickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  No tickets found
                </TableCell>
              </TableRow>
            ) : (
              visibleTickets.map((ticket) => (
                <TableRow
                  key={ticket.id}
                  hover
                  sx={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/tickets/${ticket.id}`)}
                >
                  <TableCell>{ticket.ticket_number}</TableCell>
                  <TableCell>{ticket.subject}</TableCell>
                  <TableCell>
                    <Chip
                      label={ticket.status.replace('_', ' ')}
                      color={getStatusColor(ticket.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={ticket.priority}
                      color={getPriorityColor(ticket.priority)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{ticket.customer_username || 'N/A'}</TableCell>
                  <TableCell>{ticket.assigned_username || 'Unassigned'}</TableCell>
                  <TableCell>{new Date(ticket.created_at).toLocaleString()}</TableCell>
                  <TableCell>{ticket.comment_count || 0}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {filteredTickets.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 2,
            mt: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel id="ticket-page-size-label">Show</InputLabel>
              <Select
                labelId="ticket-page-size-label"
                value={pageSize}
                label="Show"
                onChange={handlePageSizeChange}
              >
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={25}>25</MenuItem>
                <MenuItem value={50}>50</MenuItem>
                <MenuItem value={100}>100</MenuItem>
                <MenuItem value="all">All</MenuItem>
              </Select>
            </FormControl>
            <Typography variant="body2" color="textSecondary">
              {pageSize === 'all'
                ? `${filteredTickets.length} tickets`
                : `${(currentPage - 1) * pageSize + 1}–${Math.min(
                    currentPage * pageSize,
                    filteredTickets.length
                  )} of ${filteredTickets.length}`}
            </Typography>
          </Box>
          {pageSize !== 'all' && pageCount > 1 && (
            <Pagination
              count={pageCount}
              page={currentPage}
              onChange={(e, value) => setPage(value)}
              color="primary"
              shape="rounded"
            />
          )}
        </Box>
      )}
    </Layout>
  );
};

export default TicketList;
