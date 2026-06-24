import { redirect } from 'next/navigation';

export default function NewWorkOrderPage() {
  redirect('/work-orders?create=true');
}
