import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal, StatusBadge, ReportBadge, UrgencyBadge } from '../ui.jsx';
import { useReport } from '../report.jsx';
import { useAuth } from '../auth.jsx';
import { fanTag, pad2, fmt, inspectedRecently } from '../api';
import { Icon } from '../icons.jsx';
import { ITEMS } from '../planGeometry.js';
import { unitRecord } from './FloorPlan.jsx';
import EquipmentFormModal from './EquipmentFormModal.jsx';

const PREFIX = { 'Air Conditioner': 'AC', Projector: 'PRJ' };
// Tag and name of the fixture being added, so the second air conditioner becomes <room>-AC02 instead of a duplicate of AC01
const unitTag = (room, u) => (u.type === 'Electric Fan' ? fanTag(room, u.n) : `${room}-${PREFIX[u.type]}${pad2(u.n || 1)}`);
const unitName = (u, k) => (u.type === 'Electric Fan' ? `Fan ${k}` : u.type === 'Projector' ? 'Projector' : `${u.type} ${k}`);

// Opens when a PC or a fixture (air conditioner, projector, electric fan) on the floor plan is clicked: shows the equipment recorded there
// and lets an administrator add or edit it.
export default function PcModal({ layout, target, equipment, issues, staff, onInspect, onClose }) {
  const { user } = useAuth(), openReport = useReport(), admin = user?.role === 'admin', [form, setForm] = useState(null);
  const room = layout.room, unit = target.kind === 'unit' ? ITEMS.find(i => i.id === target.id) : null, n = target.n;
  const rec = unit ? unitRecord(equipment, unit) : null, items = unit ? (rec ? [rec] : []) : equipment.filter(e => e.workstation === n);
  const what = unit ? unit.title.toLowerCase() : `PC ${n}`, title = unit ? `${room} · ${unit.title}` : `${room} · PC ${n}`;
  const addDefaults = unit
    ? { room, workstation: 0, type: unit.type, name: unitName(unit, unit.n || 1), assetTag: unitTag(room, unit) }
    : { room, workstation: n, type: items.some(e => e.type === 'Desktop PC') ? 'Monitor' : 'Desktop PC' };
  return (
    <>
      <Modal title={title} size="lg" onClose={onClose}
        footer={<>{admin && (unit ? !items.length : true) && <button className="btn" onClick={() => setForm({ defaults: addDefaults })}>{unit ? `Add ${what}` : `Add equipment to PC ${n}`}</button>}<button className="btn secondary" onClick={onClose}>Close</button></>}>
        {!items.length ? <>
          <p>No equipment has been recorded for the {what} yet.</p>
          <p className="muted small">{admin ? 'Use the button below to enter it.' : 'An administrator can enter the equipment for this spot.'}</p>
        </> : <ul className="list">{items.map(e => {
          const active = issues[e._id] || [];
          return <li key={e._id}>
            <div className="row between wrap"><span><b>{e.name}</b> <small className="muted">{e.type} · {e.assetTag}</small></span><StatusBadge status={e.status} icon /></div>
            {(e.brand || e.model || e.serialNumber) && <p className="small muted">{[e.brand, e.model].filter(Boolean).join(' ')}{e.serialNumber ? ` · S/N ${e.serialNumber}` : ''}</p>}
            {active.length > 0 && <ul className="list small">{active.map(r => <li key={r._id}><Link to={'/reports?q=' + r.refNo} onClick={onClose}><b>{r.refNo}</b></Link> <UrgencyBadge urgency={r.urgency} /> <ReportBadge status={r.status} /> {r.issueCategory}, {r.issueType}</li>)}</ul>}
            <div className="row wrap actions-row">
              <Link className="btn secondary sm" to={'/equipment/' + e._id} onClick={onClose}>View details</Link>
              <button className="btn secondary sm" onClick={() => { onClose(); openReport(e._id); }}>Report an issue</button>
              {staff && (inspectedRecently(e)
                ? <span className="badge st-working" title={`Inspected ${fmt(e.lastInspection)}; the next routine check is due in 30 days`}><Icon name="check" size={12} />Inspected</span>
                : <button className="btn secondary sm" onClick={() => { onClose(); onInspect(e); }}>Start inspection</button>)}
              {admin && <button className="btn secondary sm" onClick={() => setForm({ editId: e._id })}>Edit</button>}
            </div>
          </li>;
        })}</ul>}
      </Modal>
      {form && <EquipmentFormModal editId={form.editId} defaults={form.defaults} onClose={() => setForm(null)} />}
    </>
  );
}
