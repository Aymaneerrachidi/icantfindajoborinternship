"use client";
import { useQuery } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import { GraduationCap, MapPin, ExternalLink, Loader2, Wifi } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { clsx } from "clsx";

export default function InternshipsPage() {
  const { data: jobs, isLoading } = useQuery({
    queryKey: ["internships"],
    queryFn: () => jobsApi.getInternships(30),
  });

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <GraduationCap className="w-6 h-6 text-brand-400" />
          Internships & Graduate Programs
        </h1>
        <p className="text-gray-400 mt-1">Entry-level and internship opportunities matched for students</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
        </div>
      ) : !jobs?.length ? (
        <div className="card text-center py-16">
          <GraduationCap className="w-10 h-10 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400">No internships currently available — check back soon</p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job: any) => (
            <div key={job.id} className="card hover:border-gray-700 transition-colors">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="badge-blue">Internship</span>
                    {job.remote_type === "remote" && (
                      <span className="badge-green flex items-center gap-1">
                        <Wifi className="w-2.5 h-2.5" /> Remote
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-white">{job.title}</h3>
                  <p className="text-gray-400 text-sm mt-0.5">{job.company_name}</p>
                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                    {job.location && (
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="w-3 h-3" />{job.location}
                      </span>
                    )}
                    {job.posted_at && (
                      <span className="text-xs text-gray-500">
                        {formatDistanceToNow(new Date(job.posted_at), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                  {job.required_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {job.required_skills.slice(0, 6).map((s: string) => (
                        <span key={s} className="badge-gray">{s}</span>
                      ))}
                    </div>
                  )}
                </div>
                {job.apply_url && (
                  <a
                    href={job.apply_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1 flex-shrink-0"
                  >
                    Apply <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
