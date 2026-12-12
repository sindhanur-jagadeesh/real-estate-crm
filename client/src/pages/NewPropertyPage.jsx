import { Link } from 'react-router-dom';
import PropertyWizard from '../components/PropertyWizard.jsx';

export default function NewPropertyPage() {
  return (
    <section className="page">
      <div className="resource-head">
        <h1>New property listing</h1>
        <Link to="/properties" className="btn btn-ghost btn-sm">Cancel</Link>
      </div>
      <PropertyWizard />
    </section>
  );
}
