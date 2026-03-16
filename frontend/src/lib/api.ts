import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("cc_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("cc_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { email: string; password: string; name?: string }) =>
    api.post("/auth/register", data).then((r) => r.data),
  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data).then((r) => r.data),
};

// ── Resume ────────────────────────────────────────────────────────────────────
export const resumeApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post("/resume/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then((r) => r.data);
  },
  getStatus: (resumeId: string) =>
    api.get(`/resume/${resumeId}/status`).then((r) => r.data),
  getATS: (resumeId: string) =>
    api.get(`/resume/${resumeId}/ats`).then((r) => r.data),
  generate: (data: { template?: string; job_id?: string }) =>
    api.post("/resume/generate", data).then((r) => r.data),
  analyzeLinkedIn: (profile_text: string) =>
    api.post("/resume/analyze/linkedin", { profile_text }).then((r) => r.data),
  analyzeJobDescription: (job_text: string) =>
    api.post("/resume/analyze/job-description", { job_text }).then((r) => r.data),
};

// ── Jobs ──────────────────────────────────────────────────────────────────────
export const jobsApi = {
  getFeed: (params?: { limit?: number; offset?: number; remote_only?: boolean; experience_level?: string }) =>
    api.get("/jobs/feed", { params }).then((r) => r.data),
  getInternships: (limit?: number) =>
    api.get("/jobs/internships", { params: { limit } }).then((r) => r.data),
  getSkillGap: () =>
    api.get("/jobs/skill-gap").then((r) => r.data),
  generateCoverLetter: (job_id: string, tone?: string) =>
    api.post("/jobs/cover-letter", { job_id, tone }).then((r) => r.data),
  generateOutreach: (job_id: string, recruiter_name?: string) =>
    api.post("/jobs/outreach", { job_id, recruiter_name }).then((r) => r.data),
  getApplications: () =>
    api.get("/jobs/applications").then((r) => r.data),
  saveJob: (job_id: string) =>
    api.post(`/jobs/${job_id}/save`).then((r) => r.data),
  updateApplication: (job_id: string, status: string, notes?: string) =>
    api.patch(`/jobs/${job_id}/application`, { status, notes }).then((r) => r.data),
  createAlert: (data: object) =>
    api.post("/jobs/alerts", data).then((r) => r.data),
};
