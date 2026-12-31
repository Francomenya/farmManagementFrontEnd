import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, TextField, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';

// The backend returns a generated temporary password exactly once, so show it prominently.
export default function TempPasswordDialog({ open, name, password, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(password); setCopied(true); } catch { /* user can copy by hand */ } };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Temporary password</DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>This is shown only once. Share it with {name} securely. They must change it at first sign-in.</Alert>
        <TextField fullWidth label="Temporary password" value={password || ''} InputProps={{ readOnly: true, sx: { fontFamily: 'monospace' },
          endAdornment: <InputAdornment position="end"><IconButton aria-label="Copy password" onClick={copy}><ContentCopyIcon /></IconButton></InputAdornment> }} />
        {copied && <Typography variant="caption" color="success.main">Copied to clipboard</Typography>}
      </DialogContent>
      <DialogActions><Button variant="contained" onClick={onClose}>I have saved it</Button></DialogActions>
    </Dialog>
  );
}
