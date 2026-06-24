import { redirect } from 'next/navigation';

export default function NewInvoicePage() {
  redirect('/invoices?create=true');
}
