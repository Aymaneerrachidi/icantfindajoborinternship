"use client";
import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useMutation, useQuery } from "@tanstack/react-query";
import { resumeApi } from "@/lib/api";
import { useResumeStore } from "@/lib/store";
import toast from "react-hot-toast";
import {
  Upload, FileText, CheckCircle, AlertCircle, Loader2,
  ChevronDown, ChevronUp, Lightbulb, Code2, Linkedin
} from "lucide-react";
import { clsx } from "clsx";

function ScoreBar({ label, score, issues }: { label: string; score: number; issues: string[] }) {
  const [open, setOpen] = useState(false);
  const color = score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-red-500";
  const textColor = score >= 80 ? "text-emerald-400" : score >= 60 ? "text-amber-400" : "text-red-400";

  return (
    <div className="border border-gray-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-200">{label}</span>
        <div className="flex items-center gap-2">
          <span className={clsx("text-sm font-bold", textColor)}>{score}/100</span>
          {issues.length > 0 && (
            <button onClick={() => setOpen(!open)} className="text-gray-500 hover:text-gray-300">
              {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
      <div className="h-1.5 bg-gray-800 rounded-full">
        <div className={clsx("h-full rounded-full transition-all duration-700", color)} style={{ width: `${score}%` }} />
      </div>
      {open && issues.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {issues.map((issue, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-400">
              <AlertCircle className="w-3 h-3 text-amber-500 mt-0.5 flex-shrink-0" />
              {issue}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ResumePage() {
  const { resumeId, setResumeId, parseStatus, setParseStatus, atsScore, setAtsScore, setCandidateId } = useResumeStore();
  const [activeTab, setActiveTab] = useState<"ats" | "generate" | "linkedin" | "jd">("ats");
  const [linkedinText, setLinkedinText] = useState("");
  const [jdText, setJdText] = useState("");
  const [linkedinResult, setLinkedinResult] = useState<any>(null);
  const [jdResult, setJdResult] = useState<any>(null);
  const [generatedLatex, setGeneratedLatex] = useState("");

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: resumeApi.upload,
    onSuccess: (data) => {
      setResumeId(data.resume_id);
      setParseStatus("pending");
      toast.success("Resume uploaded! Analyzing...");
      pollStatus(data.resume_id);
    },
    onError: (err: any) => toast.error(err?.response?.data?.detail || "Upload failed"),
  });

  // Poll parse status
  const pollStatus = (id: string) => {
    const interval = setInterval(async () => {
      try {
        const status = await resumeApi.getStatus(id);
        setParseStatus(status.parse_status);
        if (status.parse_status === "done") {
          clearInterval(interval);
          setAtsScore(status.ats_score);
          setCandidateId(status.candidate_id);
          toast.success("Resume analyzed!");
        } else if (status.parse_status === "failed") {
          clearInterval(interval);
          toast.error("Analysis failed — try again");
        }
      } catch {
        clearInterval(interval);
      }
    }, 2000);
  };

  // ATS analysis
  const { data: atsData } = useQuery({
    queryKey: ["ats", resumeId],
    queryFn: () => resumeApi.getATS(resumeId!),
    enabled: !!resumeId && parseStatus === "done",
  });

  // Dropzone
  const onDrop = useCallback((files: File[]) => {
    if (files[0]) uploadMutation.mutate(files[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [], "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [], "text/plain": [] },
    maxFiles: 1,
  });

  // LinkedIn analyze
  const linkedinMutation = useMutation({
    mutationFn: () => resumeApi.analyzeLinkedIn(linkedinText),
    onSuccess: (data) => setLinkedinResult(data),
    onError: () => toast.error("Analysis failed"),
  });

  // JD analyze
  const jdMutation = useMutation({
    mutationFn: () => resumeApi.analyzeJobDescription(jdText),
    onSuccess: (data) => setJdResult(data),
    onError: () => toast.error("Analysis failed"),
  });

  // Generate LaTeX
  const generateMutation = useMutation({
    mutationFn: () => resumeApi.generate({ template: "jake" }),
    onSuccess: (data) => {
      setGeneratedLatex(data.latex_source);
      toast.success("Resume generated!");
    },
    onError: () => toast.error("Generation failed — upload resume first"),
  });

  const tabs = [
    { id: "ats",      label: "ATS Analyzer" },
    { id: "generate", label: "LaTeX Generator" },
    { id: "linkedin", label: "LinkedIn Analyzer" },
    { id: "jd",       label: "Job Description" },
  ] as const;

  return (
    <div className="p-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Resume</h1>
        <p className="text-gray-400 mt-1">Analyze, optimize, and generate your resume</p>
      </div>

      {/* Upload zone */}
      <div
        {...getRootProps()}
        className={clsx(
          "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 mb-6",
          isDragActive ? "border-brand-500 bg-brand-900/20" : "border-gray-700 hover:border-gray-500 hover:bg-gray-800/30",
          uploadMutation.isPending && "pointer-events-none opacity-60"
        )}
      >
        <input {...getInputProps()} />
        {uploadMutation.isPending || parseStatus === "processing" ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-brand-400 animate-spin" />
            <p className="text-gray-300 font-medium">
              {uploadMutation.isPending ? "Uploading..." : "Analyzing resume..."}
            </p>
          </div>
        ) : parseStatus === "done" ? (
          <div className="flex flex-col items-center gap-3">
            <CheckCircle className="w-8 h-8 text-emerald-400" />
            <p className="text-emerald-400 font-medium">Resume analyzed</p>
            <p className="text-muted text-sm">Drop a new file to replace</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Upload className="w-8 h-8 text-gray-500" />
            <p className="text-gray-300 font-medium">Drop your resume here</p>
            <p className="text-muted text-sm">PDF, DOCX, or TXT · max 10MB</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={clsx(
              "flex-1 text-sm font-medium py-2 px-3 rounded-lg transition-all duration-150",
              activeTab === tab.id
                ? "bg-brand-600 text-white"
                : "text-gray-400 hover:text-gray-100"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ATS Tab */}
      {activeTab === "ats" && (
        <div>
          {!atsData ? (
            <div className="card text-center py-12">
              <FileText className="w-10 h-10 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400">Upload your resume to see your ATS score</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Overall score */}
              <div className="card bg-gradient-to-br from-gray-900 to-brand-950/10">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-semibold text-white">ATS Score</h2>
                    <p className="text-muted text-sm">Based on recruiter and ATS analysis</p>
                  </div>
                  <div className="text-right">
                    <div className={clsx("text-5xl font-bold",
                      atsData.overall_score >= 80 ? "text-emerald-400" :
                      atsData.overall_score >= 60 ? "text-amber-400" : "text-red-400"
                    )}>
                      {atsData.overall_score}
                    </div>
                    <div className="text-gray-500 text-sm">/ 100</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ScoreBar label="Keyword Coverage"    score={atsData.keyword_score}     issues={atsData.missing_keywords.slice(0, 3).map((k: string) => `Missing: ${k}`)} />
                  <ScoreBar label="Formatting Safety"   score={atsData.format_score}      issues={atsData.formatting_issues} />
                  <ScoreBar label="Achievement Metrics" score={atsData.achievement_score} issues={atsData.achievement_issues} />
                  <ScoreBar label="Clarity"             score={atsData.clarity_score}     issues={atsData.clarity_issues} />
                </div>
              </div>

              {/* Missing keywords */}
              {atsData.missing_keywords.length > 0 && (
                <div className="card">
                  <h3 className="section-title">Missing keywords</h3>
                  <div className="flex flex-wrap gap-2">
                    {atsData.missing_keywords.map((kw: string) => (
                      <span key={kw} className="badge-red">{kw}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggested bullet rewrites */}
              {atsData.suggested_bullets.length > 0 && (
                <div className="card">
                  <h3 className="section-title flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-400" />
                    Suggested bullet rewrites
                  </h3>
                  <div className="space-y-4">
                    {atsData.suggested_bullets.map((item: any, i: number) => (
                      <div key={i} className="space-y-2">
                        <div className="p-3 bg-red-900/20 border border-red-800/40 rounded-lg">
                          <p className="text-xs text-red-400 font-medium mb-1">Original</p>
                          <p className="text-sm text-gray-300">{item.original}</p>
                        </div>
                        <div className="p-3 bg-emerald-900/20 border border-emerald-800/40 rounded-lg">
                          <p className="text-xs text-emerald-400 font-medium mb-1">Improved</p>
                          <p className="text-sm text-gray-300">{item.improved}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* LaTeX Generator Tab */}
      {activeTab === "generate" && (
        <div className="card">
          <h2 className="section-title flex items-center gap-2">
            <Code2 className="w-4 h-4 text-brand-400" />
            LaTeX Resume Generator
          </h2>
          <p className="text-muted text-sm mb-4">
            Generate a professional ATS-safe resume from your profile using the Jake Gutierrez template.
          </p>
          <button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            className="btn-primary mb-4 flex items-center gap-2"
          >
            {generateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Generate resume
          </button>
          {generatedLatex && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">LaTeX source</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generatedLatex);
                    toast.success("Copied to clipboard");
                  }}
                  className="btn-ghost text-xs"
                >
                  Copy
                </button>
              </div>
              <pre className="bg-gray-950 border border-gray-800 rounded-lg p-4 text-xs text-gray-300 overflow-auto max-h-96 font-mono">
                {generatedLatex}
              </pre>
              <p className="text-muted text-xs mt-2">
                Paste into <a href="https://overleaf.com" target="_blank" rel="noreferrer" className="text-brand-400 hover:underline">Overleaf</a> to export PDF
              </p>
            </div>
          )}
        </div>
      )}

      {/* LinkedIn Analyzer Tab */}
      {activeTab === "linkedin" && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="section-title flex items-center gap-2">
              <Linkedin className="w-4 h-4 text-blue-400" />
              LinkedIn Profile Analyzer
            </h2>
            <p className="text-muted text-sm mb-4">Paste your LinkedIn profile content below.</p>
            <textarea
              value={linkedinText}
              onChange={(e) => setLinkedinText(e.target.value)}
              className="input h-48 resize-none font-mono text-sm"
              placeholder="Paste your LinkedIn profile text here (headline, about, experience...)..."
            />
            <button
              onClick={() => linkedinMutation.mutate()}
              disabled={linkedinMutation.isPending || !linkedinText.trim()}
              className="btn-primary mt-3 flex items-center gap-2"
            >
              {linkedinMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Analyze profile
            </button>
          </div>

          {linkedinResult && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="section-title mb-0">LinkedIn Score</h3>
                <span className={clsx("text-3xl font-bold",
                  linkedinResult.overall_score >= 80 ? "text-emerald-400" :
                  linkedinResult.overall_score >= 60 ? "text-amber-400" : "text-red-400"
                )}>
                  {linkedinResult.overall_score}/100
                </span>
              </div>
              {linkedinResult.rewritten_headline && (
                <div className="p-3 bg-brand-900/20 border border-brand-800/40 rounded-lg mb-4">
                  <p className="text-xs text-brand-400 font-medium mb-1">Suggested headline</p>
                  <p className="text-sm text-gray-200">{linkedinResult.rewritten_headline}</p>
                </div>
              )}
              {linkedinResult.issues?.length > 0 && (
                <ul className="space-y-2">
                  {linkedinResult.issues.map((issue: any, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className={clsx("badge mt-0.5 flex-shrink-0",
                        issue.severity === "high" ? "badge-red" :
                        issue.severity === "medium" ? "badge-yellow" : "badge-gray"
                      )}>{issue.severity}</span>
                      <span className="text-gray-300">{issue.suggestion}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Job Description Tab */}
      {activeTab === "jd" && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="section-title">Job Description Analyzer</h2>
            <p className="text-muted text-sm mb-4">Paste a job listing to see your match score and missing skills.</p>
            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              className="input h-48 resize-none text-sm"
              placeholder="Paste the job description here..."
            />
            <button
              onClick={() => jdMutation.mutate()}
              disabled={jdMutation.isPending || !jdText.trim()}
              className="btn-primary mt-3 flex items-center gap-2"
            >
              {jdMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Analyze match
            </button>
          </div>

          {jdResult && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="section-title mb-0">Match Score</h3>
                <span className={clsx("text-3xl font-bold",
                  jdResult.match_score >= 80 ? "text-emerald-400" :
                  jdResult.match_score >= 60 ? "text-amber-400" : "text-red-400"
                )}>
                  {jdResult.match_score}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-emerald-400 font-medium mb-2">Strengths</p>
                  <div className="flex flex-wrap gap-1.5">
                    {jdResult.matched_skills?.map((s: string) => (
                      <span key={s} className="badge-green">{s}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-red-400 font-medium mb-2">Missing skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {jdResult.missing_skills?.map((s: string) => (
                      <span key={s} className="badge-red">{s}</span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex gap-2 flex-wrap">
                <span className="badge-gray">{jdResult.seniority_level}</span>
                <span className="badge-gray">{jdResult.remote_type}</span>
                <span className="badge-gray">{jdResult.job_type}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
