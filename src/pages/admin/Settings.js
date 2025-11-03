// inside Settings.js (replace relevant block)
import React, { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";

export default function Settings() {
  const [costPerAction, setCostPerAction] = useState("");
  const [aiEnabled, setAiEnabled] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from("system_settings")
          .select("key, value")
          .in("key", ["cost_per_action", "ai_enabled"]);
        if (data) {
          for (const r of data) {
            if (r.key === "cost_per_action") setCostPerAction(r.value ?? "");
            if (r.key === "ai_enabled") setAiEnabled(String(r.value).toLowerCase() === "true");
          }
        }
      } catch (err) {
        console.warn("Settings read failed:", err);
      }
    })();
  }, []);

  const saveCost = async () => {
    const val = String(Number(costPerAction));
    const { error } = await supabase
      .from("system_settings")
      .upsert({ key: "cost_per_action", value: val }, { onConflict: "key" });
    if (error) alert("Failed to save: " + error.message);
    else alert("Saved");
  };

  return (
    <div>
      <h2 className="text-2xl mb-4">Settings</h2>
      <div className="p-4 rounded shadow-sm mb-4">
        <div className="text-sm">Cost per AI action (USD)</div>
        <input
          type="number"
          step="0.001"
          className="mt-2 p-2 border rounded"
          value={costPerAction}
          onChange={(e) => setCostPerAction(e.target.value)}
        />
        <div className="mt-2">
          <button onClick={saveCost} className="px-3 py-2 rounded bg-primary text-white">Save</button>
        </div>
      </div>

      <div className="p-4 rounded shadow-sm">
        <div className="text-sm">AI Enabled</div>
        <div className="mt-2">
          <button
            className={`px-3 py-2 rounded ${aiEnabled ? "bg-primary text-white" : "border"}`}
            onClick={async () => {
              const newVal = !aiEnabled;
              const { error } = await supabase
                .from("system_settings")
                .upsert({ key: "ai_enabled", value: newVal ? "true" : "false" }, { onConflict: "key" });
              if (error) return alert("Failed to toggle: " + error.message);
              setAiEnabled(newVal);
            }}
          >
            {aiEnabled ? "Disable AI" : "Enable AI"}
          </button>
        </div>
      </div>
    </div>
  );
}
