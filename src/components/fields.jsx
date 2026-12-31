import { Controller } from 'react-hook-form';
import { MenuItem, TextField } from '@mui/material';

// Text/select field wired to react-hook-form with error display.
export function Field({ control, name, label, select, options, children, helperText, ...rest }) {
  return (
    <Controller name={name} control={control} render={({ field, fieldState }) => (
      <TextField {...field} label={label} select={select} fullWidth error={!!fieldState.error}
        helperText={fieldState.error?.message || helperText} InputLabelProps={rest.type === 'date' ? { shrink: true } : undefined} {...rest}>
        {select && (children || options?.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>))}
      </TextField>
    )} />
  );
}
