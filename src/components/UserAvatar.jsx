import { useEffect, useState } from 'react';
import { Avatar } from '@mui/material';
import { fetchBlobUrl } from '../api/client';
import { initials } from '../utils/format';

// The photo endpoint needs the Authorization header, so it is fetched as a blob (a plain <img src> cannot send it).
// Falls back to initials when there is no photo or it cannot be loaded. `version` changes after an upload so the image refreshes.
export function usePhotoUrl(url, version) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!url) { setSrc(''); return undefined; }
    let alive = true; let made = '';
    fetchBlobUrl(url.replace(/^\/api\/v1/, '')).then((u) => { made = u; if (alive) setSrc(u); else URL.revokeObjectURL(u); }).catch(() => { if (alive) setSrc(''); });
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [url, version]);
  return src;
}

export default function UserAvatar({ profile, sx, ...rest }) {
  const src = usePhotoUrl(profile?.profile_photo_url, profile?.profile_photo);
  return <Avatar src={src || undefined} alt={profile?.full_name || ''} sx={sx} {...rest}>{initials(profile?.full_name)}</Avatar>;
}
