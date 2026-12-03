import {Clock3} from 'lucide-react';
import useVerification from '../../hooks/useVerification';
// Shown to a signed-in resident whose details the barangay has not verified yet.
// `compact` is a one-line form for pages that already have other content.
export default function VerificationNotice({compact=false,className=''}){
  if(useVerification()!==false) return null;
  return <div role="status" className={`flex items-start gap-3 rounded-control border border-status-investigation bg-amber-50 p-4 text-sm leading-6 text-ink ${className}`}>
    <Clock3 size={18} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true"/>
    <p><strong>Your account is waiting for barangay verification</strong>, usually within 1–3 days. You can update your profile and prepare a draft now, but you can submit a report only after the barangay verifies your resident details.{!compact && ' For urgent concerns, please visit or contact the barangay hall directly.'} <a className="text-link" href="/resident/profile">Review your profile</a>.</p>
  </div>;
}
