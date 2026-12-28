import { Link } from 'react-router-dom';
import PropertyWizard from '../components/PropertyWizard.jsx';

export default function NewPropertyPage() {
  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">New property listing</h1>
          <p className="mt-1 text-sm text-slate-400">
            Complete the 5-step wizard — your draft is saved automatically in localStorage.
          </p>
        </div>
        <Link
          to="/properties"
          className="rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
        >
          Cancel
        </Link>
      </div>
      <PropertyWizard />
    </section>
  );
}
