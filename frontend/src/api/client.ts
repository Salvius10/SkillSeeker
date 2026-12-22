import axios from 'axios';
import { supabase } from '../lib/supabase';
import type { Challenge, ChallengeTeam, MyTeamEntry, NewsComment, Notification, SampleFile, Submission, SubmissionMessage } from '../types';

const BASE_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:3001';

const api = axios.create({ baseURL: BASE_URL });

api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

api.interceptors.response.use(
  res => res,
  async err => {
    if (err.response?.status === 401) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        // Active session but got 401 — sign out so the user can re-authenticate
        await supabase.auth.signOut();
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const syncMe = (token: string) =>
  axios.post(`${BASE_URL}/auth/sync`, {}, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.data);
export const getMe = () => api.get('/auth/me').then(r => r.data);

// Challenges
export const getChallenges = (params?: { filter?: string; minPoints?: number; includeDrafts?: boolean }) =>
  api.get('/challenges', { params }).then(r => r.data);
/**
 * The server marks each challenge with your own submission only when you are an employee.
 * An admin in employee view gets the same marks from their own submissions (newest first).
 */
export function withMySubmissions(challenges: Challenge[], mine: Submission[]): Challenge[] {
  const latest = new Map<string, Submission>();
  for (const s of mine) if (!latest.has(s.challenge_id)) latest.set(s.challenge_id, s);
  return challenges.map(c => {
    const s = latest.get(c.id);
    return s ? { ...c, my_submission_status: s.status, my_submission_id: s.id, my_submission_type: s.submission_type ?? null } : c;
  });
}
// Sample input files on a challenge
export const getSampleFiles = (challengeId: string): Promise<SampleFile[]> =>
  api.get(`/challenges/${challengeId}/samples`).then(r => r.data);
export const uploadSample = (challengeId: string, file: File): Promise<SampleFile[]> =>
  api.post(`/challenges/${challengeId}/samples`, file, {
    headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) },
  }).then(r => r.data);
export const deleteSample = (challengeId: string, fileId: string): Promise<SampleFile[]> =>
  api.delete(`/challenges/${challengeId}/samples/${fileId}`).then(r => r.data);
export const getChallenge = (id: string): Promise<Challenge> =>
  api.get(`/challenges/${id}`).then(r => r.data);
export const createChallenge = (body: object) =>
  api.post('/challenges', body).then(r => r.data);
export const updateChallenge = (id: string, body: object) =>
  api.put(`/challenges/${id}`, body).then(r => r.data);
export const deleteChallenge = (id: string) =>
  api.delete(`/challenges/${id}`);

// Picks
export const getMyPicks = (): Promise<string[]> =>
  api.get('/picks/my').then(r => r.data);
export const pickChallenge = (id: string) =>
  api.post('/picks', { challenge_id: id }).then(r => r.data);
export const unpickChallenge = (id: string) =>
  api.delete(`/picks/${id}`).then(r => r.data);
export const getChallengeTeam = (challengeId: string): Promise<{ team: ChallengeTeam | null; members: { id: string; name: string }[] }> =>
  api.get(`/picks/${challengeId}/team`).then(r => r.data);
export const getTeamInviteCode = (challengeId: string): Promise<{ invite_code: string }> =>
  api.post(`/picks/${challengeId}/invite`).then(r => r.data);
export const joinTeam = (inviteCode: string) =>
  api.post('/picks/join', { invite_code: inviteCode }).then(r => r.data);
export const getMyTeams = (): Promise<MyTeamEntry[]> =>
  api.get('/picks/my/teams').then(r => r.data);

// Submissions
export const getSubmissions = () => api.get('/submissions').then(r => r.data);
export const getMySubmissions = () => api.get('/submissions/my').then(r => r.data);
export const submitChallenge = (challenge_id: string, content: string, submission_type?: string) =>
  api.post('/submissions', { challenge_id, content, submission_type }).then(r => r.data);
/** `share` is the percent of the points to give; the API needs it on approval. */
export const reviewSubmission = (id: string, status: 'approved' | 'rejected', feedback?: string, share?: number) =>
  api.put(`/submissions/${id}/review`, { status, feedback, share }).then(r => r.data);
export const getSubmissionMessages = (id: string): Promise<SubmissionMessage[]> =>
  api.get(`/submissions/${id}/messages`).then(r => r.data);
export const postSubmissionMessage = (id: string, message: string): Promise<SubmissionMessage> =>
  api.post(`/submissions/${id}/messages`, { message }).then(r => r.data);
export const resubmitChallenge = (id: string, content: string, submission_type?: string) =>
  api.put(`/submissions/${id}/resubmit`, { content, submission_type }).then(r => r.data);

// Challenge social thread
export const getChallengeComments = (challengeId: string) =>
  api.get(`/challenges/${challengeId}/comments`).then(r => r.data);
export const postChallengeComment = (challengeId: string, message: string) =>
  api.post(`/challenges/${challengeId}/comments`, { message }).then(r => r.data);
export const toggleCommentLike = (challengeId: string, commentId: string) =>
  api.post(`/challenges/${challengeId}/comments/${commentId}/like`).then(r => r.data);

// Leaderboard
export const getLeaderboard = (period?: 'all' | 'month') =>
  api.get('/leaderboard', { params: period === 'month' ? { period: 'month' } : undefined }).then(r => r.data);

// News — returns paginated response { posts, total, hasMore, limit, offset }
export const getNews = (offset = 0, limit = 20) =>
  api.get('/news', { params: { offset, limit } }).then(r => r.data);
export const reactToPost = (id: string, type: 'celebrate') =>
  api.post(`/news/${id}/react`, { type }).then(r => r.data);
export const getNewsComments = (id: string): Promise<NewsComment[]> =>
  api.get(`/news/${id}/comments`).then(r => r.data);
export const postNewsComment = (id: string, message: string): Promise<NewsComment> =>
  api.post(`/news/${id}/comments`, { message }).then(r => r.data);

// Live updates (the admin's review count)
export const subscribeToNotifications = (token: string, callback: (data: Notification) => void): EventSource => {
  const es = new EventSource(`${BASE_URL}/notifications/stream?token=${encodeURIComponent(token)}`);
  es.onmessage = (e) => { try { callback(JSON.parse(e.data)); } catch {} };
  return es;
};

// Profile
export const getProfile = () => api.get('/profile').then(r => r.data);
