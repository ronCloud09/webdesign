# Weekly Progress Report – eLABorate
**Course:** DCIT 26 – Application Development and Emerging Technologies
**Section:** BSIT 3-4 · **Instructor/Prepared by:** Railey Andrei O. Acosta
**Team:** Bartolome, Ron Rashley P. · Garcia, Diana Jan G. · Macaranas, Hanna Kim M. · Villarosa, Novel Rose C.
**Reporting period:** ____________ to ____________

## 1. Project summary
eLABorate is a MERN web application that lets students report faulty computer-laboratory equipment, and lets administrators and technicians monitor equipment status, manage maintenance records and export data.

## 2. Work completed this week
| Milestone | Task | Status | In charge |
|---|---|---|---|
| 1 | Proposal, scope, wireframe (Home screen mockup) | Done | All |
| 2 | React components, core views and routing (Home, Equipment, Reports, Lab Map, Admin, Login) | Done | Garcia, Macaranas, Villarosa |
| 3 | Express API, Mongoose models, MongoDB connection, CRUD endpoints, JWT auth, photo upload, CSV export, seed data | Done | Bartolome |
| 4 | Frontend–API integration, responsive styling | In progress (core done, testing pending) | Garcia, Macaranas, Villarosa |
| 5 | Final fixes, documentation, deployment/demo, presentation | Pending (README done) | All |

### Technical highlights
* Implemented role-based access (student, technician, admin) with JWT and bcrypt password hashing.
* Report submission automatically updates equipment status; repair progress syncs it back (Working → Needs Attention/Broken → Under Repair → Working).
* Reports keep a chronological history with resolution notes and optional photo attachment (images only, max 5 MB).
* Dashboard statistics are computed live from MongoDB (20 seeded items: 17 working, 1 needs attention, 1 broken, 1 under repair).
* Equipment table supports search, filter by status/type, and sorting; admin can export equipment and reports to CSV.

## 3. Screens delivered
Home dashboard (overview cards, explore links, recent reports, maintenance reminder) · Equipment list · Report form and report history · Laboratory map · Admin equipment CRUD and export · Login/Register.

## 4. Testing checklist (tick as completed)
- [ ] Register a new student and log in
- [ ] Student submits a report with and without a photo
- [ ] Equipment status changes after a report is submitted
- [ ] Technician sets a report to In Progress, then Resolved with notes
- [ ] Student cannot open Admin page or see other students' reports
- [ ] Admin adds, edits and deletes equipment; duplicate asset tag shows an error
- [ ] CSV exports open correctly in Excel
- [ ] Layout works on phone-width screens

## 5. Problems / challenges
_(Fill in, e.g. MongoDB setup, merge conflicts, deciding the data model addition for report history.)_

## 6. Plan for next week
* Complete integration testing and fix bugs found.
* Polish responsive layout and form validation messages.
* Prepare deployment (Atlas + hosting) and demo script.
* Finalize documentation and presentation slides.

## 7. Notes for instructor
* Data model follows the proposal; `history[]` was added to the Report entity to support Feature 4.
* Milestone target dates were "TBD" in the proposal; please confirm them.

## 8. Improvement round (added)
Implemented the improvement list: five equipment statuses, report reference numbers and the Assigned status, status recalculation across multiple reports, maintenance records, routine inspections, QR labels, configurable lab layout, paginated and filterable lists, dashboard analytics, four CSV exports, light/dark themes, simplified design without emojis and accessibility work. See `docs/IMPROVEMENTS.md`.
**Testing status:** code was syntax-checked only; end-to-end testing against MongoDB is still to be done by the team. Additional checks to tick:
- [ ] Two reports on one unit: resolve one, status still reflects the other
- [ ] Resolve without notes is rejected
- [ ] Inspection with a failed item creates a linked report
- [ ] QR code opens the equipment page on a phone
- [ ] Filters persist after paging and browser back
- [ ] Dark and light themes on every page
- [ ] CSV exports match the filtered list
