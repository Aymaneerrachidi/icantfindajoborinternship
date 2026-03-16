"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { jobsApi } from "@/lib/api";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { Bell, BellRing, Check, Loader2 } from "lucide-react";
import { clsx } from "clsx";

const LEVELS = ["intern", "junior", "mid", "senior"];
const FREQUENCIES = [
  { value: "instant", label: "Instant", desc: "As soon as new matches appear" },
  { value: "daily",   label: "Daily",   desc: "Once a day digest" },
  { value: "weekly",  label: "Weekly",  desc: "Weekly roundup" },
];

export default function AlertsPage() {
  const [created, setCreated] = useState(false);
  const [roles, setRoles] = useState("");
  const [locations, setLocations] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [level, setLevel] = useState("");
  const [frequency, setFrequency] = useState("daily");

  const mutation = useMutation({
    mutationFn: (data: any) => jobsApi.createAlert(data),
    onSuccess: () => {
      setCreated(true);
      toast.success("Alert created! You'll be notified of new matches.");
    },
    onError: () => toast.error("Failed to create alert"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      roles: roles.split(",").map((r) => r.trim()).filter(Boolean),
      locations: locations.split(",").map((l) => l.trim()).filter(Boolean),
      remote_only: remoteOnly,
      experience_level: level || null,
      frequency,
      channels: ["email", "dashboard"],
    });
  };

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Job Alerts</h1>
        <p className="text-gray-400 mt-1">Get notified when new matching opportunities appear</p>
      </div>

      {created ? (
        <div className="card border-emerald-800 bg-emerald-900/10 text-center py-12">
          <div className="w-12 h-12 bg-emerald-600/20 border border-emerald-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check className="w-6 h-6 text-emerald-400" />
          </div>
          <h2 className="font-semibold text-white mb-2">Alert active!</h2>
          <p className="text-gray-400 text-sm">
            You'll receive {frequency} notifications when new matches arrive.
          </p>
          <button onClick={() => setCreated(false)} className="btn-secondary mt-4 text-sm">
            Create another
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card space-y-6">
          <div>
            <label className="label">Target roles</label>
            <input
              className="input"
              value={roles}
              onChange={(e) => setRoles(e.target.value)}
              placeholder="Software Engineer, ML Engineer, Frontend Developer"
            />
            <p className="text-xs text-gray-500 mt-1">Comma-separated</p>
          </div>

          <div>
            <label className="label">Locations</label>
            <input
              className="input"
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
              placeholder="New York, San Francisco, London"
            />
          </div>

          <div>
            <label className="label">Experience level</label>
            <div className="flex gap-2 flex-wrap">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLevel(level === l ? "" : l)}
                  className={clsx(
                    "badge cursor-pointer capitalize transition-all",
                    level === l ? "badge-blue" : "badge-gray"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRemoteOnly(!remoteOnly)}
              className={clsx(
                "w-10 h-5 rounded-full transition-colors relative",
                remoteOnly ? "bg-brand-600" : "bg-gray-700"
              )}
            >
              <span className={clsx(
                "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all",
                remoteOnly ? "left-5" : "left-0.5"
              )} />
            </button>
            <label className="text-sm text-gray-300">Remote jobs only</label>
          </div>

          <div>
            <label className="label">Alert frequency</label>
            <div className="grid grid-cols-3 gap-3">
              {FREQUENCIES.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFrequency(f.value)}
                  className={clsx(
                    "p-3 rounded-lg border text-left transition-all",
                    frequency === f.value
                      ? "border-brand-600 bg-brand-600/10 text-brand-400"
                      : "border-gray-700 text-gray-400 hover:border-gray-600"
                  )}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    {frequency === f.value
                      ? <BellRing className="w-3.5 h-3.5" />
                      : <Bell className="w-3.5 h-3.5" />}
                    <span className="text-sm font-medium">{f.label}</span>
                  </div>
                  <p className="text-xs opacity-70">{f.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
            Create alert
          </button>
        </form>
      )}
    </div>
  );
}
