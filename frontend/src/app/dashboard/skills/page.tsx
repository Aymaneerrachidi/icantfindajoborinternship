"use client";
import { useQuery } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import { TrendingUp, BookOpen, ExternalLink, Loader2 } from "lucide-react";
import { clsx } from "clsx";

function SkillBar({ skill, frequency, max }: { skill: string; frequency: number; max: number }) {
  const pct = (frequency / max) * 100;
  return (
    <div className="flex items-center gap-4">
      <div className="w-32 text-sm text-gray-200 truncate flex-shrink-0">{skill}</div>
      <div className="flex-1 h-2 bg-gray-800 rounded-full">
        <div
          className="h-full bg-brand-500 rounded-full transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-500 w-16 text-right">{frequency} roles</span>
    </div>
  );
}

export default function SkillsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["skill-gap"],
    queryFn: jobsApi.getSkillGap,
  });

  if (isLoading) {
    return (
      <div className="p-8 flex justify-center">
        <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
      </div>
    );
  }

  const missingSkills = data?.missing_skills || [];
  const learningPaths = data?.learning_paths || [];
  const coverage = data?.coverage_rate || 0;
  const maxFreq = missingSkills[0]?.frequency || 1;

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Skill Gap Analysis</h1>
        <p className="text-gray-400 mt-1">Based on your top {missingSkills.length > 0 ? "20" : "0"} job matches</p>
      </div>

      {/* Coverage overview */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title mb-0">Skill coverage</h2>
          <span className={clsx("text-2xl font-bold",
            coverage >= 0.7 ? "text-emerald-400" : coverage >= 0.5 ? "text-amber-400" : "text-red-400"
          )}>
            {Math.round(coverage * 100)}%
          </span>
        </div>
        <div className="h-3 bg-gray-800 rounded-full">
          <div
            className={clsx("h-full rounded-full transition-all duration-700",
              coverage >= 0.7 ? "bg-emerald-500" : coverage >= 0.5 ? "bg-amber-500" : "bg-red-500"
            )}
            style={{ width: `${coverage * 100}%` }}
          />
        </div>
        <p className="text-muted text-sm mt-3">
          {coverage >= 0.7
            ? "Strong coverage. Focus on depth over breadth."
            : coverage >= 0.5
            ? "Good foundation. Fill in the key gaps below."
            : "Significant gaps detected. Prioritize the top skills below."}
        </p>
      </div>

      {/* Missing skills chart */}
      {missingSkills.length > 0 && (
        <div className="card mb-6">
          <h2 className="section-title">Skills missing in target roles</h2>
          <div className="space-y-3">
            {missingSkills.map((item: any) => (
              <SkillBar key={item.skill} skill={item.skill} frequency={item.frequency} max={maxFreq} />
            ))}
          </div>
        </div>
      )}

      {/* Learning paths */}
      {learningPaths.length > 0 && (
        <div className="space-y-4">
          <h2 className="section-title">Recommended learning paths</h2>
          {learningPaths.map((path: any) => (
            <div key={path.skill} className="card">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-white">{path.skill}</h3>
                  <p className="text-muted text-sm">Needed in {path.frequency} target roles · ~{path.estimated_time}</p>
                </div>
                <TrendingUp className="w-4 h-4 text-brand-400 flex-shrink-0 mt-0.5" />
              </div>
              <ul className="space-y-2">
                {path.resources.map((resource: string, i: number) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-400">
                    <BookOpen className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" />
                    {resource}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {!data && (
        <div className="card text-center py-16">
          <TrendingUp className="w-10 h-10 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400">Upload your resume and let job matching run to see skill gaps</p>
        </div>
      )}
    </div>
  );
}
