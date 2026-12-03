import { useState } from 'react';
import { download, qs } from './api';
import { useToast } from './ui.jsx';
// Exports honour the filters currently applied on the page
export default function ExportButton({ type, params = {}, label }) {
  const [busy, setBusy] = useState(false), toast = useToast();
  const { page, limit, sort, ...filters } = params;
  const go = async () => { setBusy(true); try { await download('/export/' + type + qs(filters), type + '.csv'); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  return <button className="btn secondary" disabled={busy} onClick={go}>{busy ? 'Exporting…' : label}</button>;
}
