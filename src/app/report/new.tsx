// The old single-page form is gone: every report goes through the 4-step wizard.
import { Redirect } from 'expo-router';

export default function NewReportRedirect() {
  return <Redirect href="/ecopuan/contribute" />;
}
