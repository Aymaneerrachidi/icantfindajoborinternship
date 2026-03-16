import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  token: string | null;
  user: { id: string; email: string; name?: string; plan: string } | null;
  setAuth: (token: string, user: AuthState["user"]) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setAuth: (token, user) => {
        localStorage.setItem("cc_token", token);
        set({ token, user });
      },
      logout: () => {
        localStorage.removeItem("cc_token");
        set({ token: null, user: null });
      },
    }),
    { name: "cc_auth" }
  )
);

interface ResumeState {
  resumeId: string | null;
  parseStatus: string | null;
  atsScore: number | null;
  candidateId: string | null;
  setResumeId: (id: string) => void;
  setParseStatus: (status: string) => void;
  setAtsScore: (score: number) => void;
  setCandidateId: (id: string) => void;
}

export const useResumeStore = create<ResumeState>()((set) => ({
  resumeId: null,
  parseStatus: null,
  atsScore: null,
  candidateId: null,
  setResumeId: (id) => set({ resumeId: id }),
  setParseStatus: (status) => set({ parseStatus: status }),
  setAtsScore: (score) => set({ atsScore: score }),
  setCandidateId: (id) => set({ candidateId: id }),
}));
