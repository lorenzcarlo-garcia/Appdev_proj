import api from './api';
// Active areas/puroks for the resident report form.
export async function listAreas(signal) {
  const {data} = await api.get('/areas', {signal});
  return data.areas;
}
// Active puroks for the registration form, before sign-in.
export async function listPublicPuroks(signal) {
  const {data} = await api.get('/public/puroks', {signal});
  return data.puroks;
}
