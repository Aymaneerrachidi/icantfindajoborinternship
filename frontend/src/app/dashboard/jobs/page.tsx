"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Briefcase, MapPin, Wifi, Clock, Bookmark, FileText,
  ChevronRight, Loader2, Filter
} from "lucide-react";
import { clsx } from "clsx";
import { formatDistanceToNow } from "date-fns";

function MatchBadge({ score }: { score: number }) {
  return (
    <span className={clsx(
      "badge font-semibold",
      score >= 80 ? "badge-green" :
      score >= 60 ? "badge-yellow" : "badge-gray"
    )}>
      {Math.round(score)}% match
    </span>
  );
}

function JobCard({ match, onSave, onCoverLetter }: {
  match: any;
  onSave: (id: string) => void;
  onCoverLetter: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const job = match.job;

  return (
    <div className="card hover:border-gray-700 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <MatchBadge score={match.overall_score} />
            {job.experience_level && <span className="badge-blue">{job.experience_level}</span>}
            {job.remote_type === "remote" && <span className="badge-green">Remote</span>}
            {job.remote_type === "hybrid" && <span className="badge-yellow">Hybrid</span>}
          </div>
          <h3 className="font-semibold text-white text-base mt-1">{job.title}</h3>
          <p className="text-gray-400 text-sm">{job.company_name}</p>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {job.location && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <MapPin className="w-3 h-3" />{job.location}
              </span>
            )}
            {job.posted_at && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                {formatDistanceToNow(new Date(job.posted_at), { addSuffix: true })}
              </span>
            )}
            {job.salary_min && (
              <span className="text-xs text-gray-500">
                ${(job.salary_min / 1000).toFixed(0)}k–${(job.salary_max / 1000).toFixed(0)}k
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 flex-shrink-0">
          <a href={job.apply_url} target="_blank" rel="noreferrer" className="btn-primary text-xs px-3 py-1.5">
            Apply
          </a>
          <button onClick={() => onSave(job.id)} className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1">
            <Bookmark className="w-3 h-3" /> Save
          </button>
        </div>
      </div>

      {/* Matched/missing skills */}
      {(match.matched_skills?.length > 0 || match.missing_skills?.length > 0) && (
        <div className="mt-4 pt-4 border-t border-gray-800">
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300"
          >
            <ChevronRight className={clsx("w-3 h-3 transition-transform", expanded && "rotate-90")} />
            {expanded ? "Hide" : "Show"} skill breakdown
          </button>

          {expanded && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {match.matched_skills?.length > 0 && (
                <div>
                  <p className="text-xs text-emerald-400 font-medium mb-1.5">You have</p>
                  <div className="flex flex-wrap gap-1">
                    {match.matched_skills.map((s: string) => (
                      <span key={s} className="badge-green text-xs">{s}</span>
                    ))}
                  </div>
                </div>
              )}
              {match.missing_skills?.length > 0 && (
                <div>
                  <p className="text-xs text-red-400 font-medium mb-1.5">You need</p>
                  <div className="flex flex-wrap gap-1">
                    {match.missing_skills.map((s: string) => (
                      <span key={s} className="badge-red text-xs">{s}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Reasons */}
      {match.reasons?.length > 0 && expanded && (
        <ul className="mt-3 space-y-1">
          {match.reasons.map((r: string, i: number) => (
            <li key={i} className="text-xs text-gray-400 flex items-center gap-1.5">
              <span className="w-1 h-1 bg-brand-500 rounded-full" />
              {r}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 pt-3 border-t border-gray-800">
        <button
          onClick={() => onCoverLetter(job.id)}
          className="btn-ghost text-xs flex items-center gap-1.5"
        >
          <FileText className="w-3 h-3" /> Generate cover letter
        </button>
      </div>
    </div>
  );
}

export default function JobsPage() {
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [levelFilter, setLevelFilter] = useState("");
  const qc = useQueryClient();

  const { data: feed, isLoading } = useQuery({
    queryKey: ["job-feed", remoteOnly, levelFilter],
    queryFn: () => jobsApi.getFeed({
      limit: 30,
      remote_only: remoteOnly,
      experience_level: levelFilter || undefined,
    }),
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: jobsApi.saveJob,
    onSuccess: () => toast.success("Job saved"),
  });

  const [generatingCoverLetter, setGeneratingCoverLetter] = useState<string | null>(null);
  const [coverLetterContent, setCoverLetterContent] = useState<{ jobId: string; content: string } | null>(null);

  const handleCoverLetter = async (jobId: string) => {
    setGeneratingCoverLetter(jobId);
    try {
      const res = await jobsApi.generateCoverLetter(jobId);
      setCoverLetterContent({ jobId, content: res.content });
      toast.success("Cover letter ready!");
    } catch {
      toast.error("Failed to generate — upload resume first");
    } finally {
      setGeneratingCoverLetter(null);
    }
  };

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Job Feed</h1>
        <p className="text-gray-400 mt-1">Matched to your profile, ranked by compatibility</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm text-gray-500">Filters:</span>
        </div>
        <button
          onClick={() => setRemoteOnly(!remoteOnly)}
          className={clsx("badge cursor-pointer transition-all", remoteOnly ? "badge-green" : "badge-gray")}
        >
          <Wifi className="w-3 h-3 mr-1" /> Remote only
        </button>
        {["intern", "junior", "mid", "senior"].map((level) => (
          <button
            key={level}
            onClick={() => setLevelFilter(levelFilter === level ? "" : level)}
            className={clsx("badge cursor-pointer transition-all capitalize", levelFilter === level ? "badge-blue" : "badge-gray")}
          >
            {level}
          </button>
        ))}
      </div>

      {/* Cover letter modal */}
      {coverLetterContent && (
        <div className="card border-brand-800 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-white">Generated Cover Letter</h3>
            <button onClick={() => setCoverLetterContent(null)} className="btn-ghost text-xs">Close</button>
          </div>
          <pre className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed font-sans">{coverLetterContent.content}</pre>
          <button
            onClick={() => {
              navigator.clipboard.writeText(coverLetterContent.content);
              toast.success("Copied!");
            }}
            className="btn-secondary text-xs mt-3"
          >
            Copy to clipboard
          </button>
        </div>
      )}

      {/* Job list */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
        </div>
      ) : !feed?.length ? (
        <div className="card text-center py-16">
          <Briefcase className="w-10 h-10 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400">No jobs found — upload your resume to get personalized matches</p>
        </div>
      ) : (
        <div className="space-y-4">
          {feed.map((match: any) => (
            <JobCard
              key={match.job.id}
              match={match}
              onSave={saveMutation.mutate}
              onCoverLetter={handleCoverLetter}
            />
          ))}
        </div>
      )}
    </div>
  );
}
