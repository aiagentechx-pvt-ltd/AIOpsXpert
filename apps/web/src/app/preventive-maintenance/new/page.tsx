import { redirect } from 'next/navigation';

export default function NewPmSchedulePage() {
  redirect('/preventive-maintenance?create=true');
}
