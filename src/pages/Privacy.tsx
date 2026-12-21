import { go } from './Landing';

export default function Privacy() {
  return (
    <div className="page narrow">
      <h1>Privacy &amp; responsible use</h1>
      <p className="lead">How Document Studio handles your data, and what it will and will not help you create.</p>

      <section className="card">
        <h3>Local-only processing</h3>
        <p className="small">Document Studio runs entirely in your browser. Projects, uploaded assets, brand kit, settings and export history are stored in your browser's local storage on this device only. Nothing is uploaded to a server, shared with third parties, or used for tracking. There are no accounts and no analytics.</p>
        <p className="small">Consequences to know: clearing browser data deletes your work; work does not sync between devices unless you use the workspace backup (Settings → Export/Import). Large images count against your browser's storage quota — if saving fails, the app will tell you.</p>
      </section>

      <section className="card">
        <h3>Your controls</h3>
        <ul className="small">
          <li>Delete any project, asset or export at any time.</li>
          <li>Export a full workspace backup as JSON from Settings.</li>
          <li>Delete everything on this device from Settings → “Delete all my data”.</li>
        </ul>
      </section>

      <section className="card call warning">
        <h3>Supported scope</h3>
        <p className="small">Organisation-issued documents: employee/staff credentials, membership cards, student cards, event passes, visitor and contractor badges, volunteer passes, certificates, fictional props, mockups and clearly marked sample designs.</p>
      </section>

      <section className="card call warning">
        <h3>Excluded scope</h3>
        <p className="small">Document Studio does not create or imitate government identity documents, passports, driver's licences, visas, proof-of-address or utility records, bank statements, payslips or other evidence that could be mistaken for authentic records. It does not reproduce official seals, security features or machine-readable zones, and it makes no claim that generated files can pass identity verification.</p>
        <p className="small">Card and badge templates carry a locked, non-removable “SAMPLE · NOT VALID” mark. QR codes may link only to organisation-controlled internal pages and never imply government verification. Only upload images and personal data you have the right to use, and delete them when no longer needed.</p>
      </section>

      <section className="card">
        <h3>Terms</h3>
        <p className="small">By using Document Studio you agree to use it only for the legitimate purposes above and to comply with applicable laws. You are responsible for the content you create and for ensuring any organisation documents you issue are authorised by that organisation.</p>
        <p className="small"><button className="link" onClick={() => go('/help')}>Back to help centre</button></p>
      </section>
    </div>
  );
}
