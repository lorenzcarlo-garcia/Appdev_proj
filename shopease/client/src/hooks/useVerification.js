import {useEffect,useState} from 'react';
import {useAuth} from './useAuth';
import {getOwnProfile} from '../services/management';
// Live barangay-verification status for the signed-in resident: starts from the session,
// then refreshes from the server (and again on window focus / after a profile edit) so a
// resident the barangay just verified can submit without reloading the page.
// Returns true, false, or null for a non-resident.
export default function useVerification(){
  const {user}=useAuth();
  const resident = Boolean(user && user.role==='resident');
  const [verified,setVerified]=useState(resident ? user.is_verified!==false : null);
  useEffect(()=>{
    if(!resident) return undefined;
    const controller=new AbortController();
    const load=()=>getOwnProfile({},controller.signal)
      .then(({profile})=>{ if(!controller.signal.aborted && profile) setVerified(profile.is_verified===true || profile.is_verified===1); })
      .catch(()=>{});
    load();
    window.addEventListener('focus',load);
    window.addEventListener('bantaylog:profile-updated',load);
    return ()=>{ controller.abort(); window.removeEventListener('focus',load); window.removeEventListener('bantaylog:profile-updated',load); };
  },[resident,user?.id]);
  return resident ? verified : null;
}
