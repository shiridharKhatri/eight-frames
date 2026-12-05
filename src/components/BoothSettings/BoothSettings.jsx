import { COUNTDOWN_OPTIONS } from '../../hooks/usePreferences.js';
import { POSE_COLLECTIONS } from '../../data/poses.js';
import './BoothSettings.css';

function Toggle({ checked, onChange, children, disabled }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span className="switch" aria-hidden="true" />
      {children}
    </label>
  );
}

export default function BoothSettings({ prefs, update, locked, camera }) {
  const devices = camera.devices || [];
  const currentId = camera.info?.deviceId;
  return (
    <details className="booth-settings">
      <summary className="label">Booth settings</summary>
      <div className="booth-settings__body">
        <fieldset className="booth-settings__group" disabled={locked}>
          <legend className="label">Seconds per pose</legend>
          <div className="chips" role="radiogroup" aria-label="Countdown seconds">
            {COUNTDOWN_OPTIONS.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={prefs.countdown === s} className="chip" onClick={() => update({ countdown: s })}>
                {s} sec
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="label">Pose directions</span>
          <select className="select" value={prefs.poseCollection} onChange={(e) => update({ poseCollection: e.target.value })} disabled={locked}>
            {Object.entries(POSE_COLLECTIONS).map(([id, c]) => (
              <option key={id} value={id}>{c.name}</option>
            ))}
          </select>
        </label>

        {devices.length > 1 && (
          <label className="field">
            <span className="label">Camera</span>
            <select className="select" value={currentId || ''} onChange={(e) => camera.switchTo(e.target.value)} disabled={locked}>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
              ))}
            </select>
          </label>
        )}

        <div className="booth-settings__toggles">
          <Toggle checked={prefs.flash} onChange={(v) => update({ flash: v })}>Flash</Toggle>
          <Toggle checked={prefs.sound} onChange={(v) => update({ sound: v })}>Sound effects</Toggle>
          <Toggle checked={prefs.reviewEnabled} onChange={(v) => update({ reviewEnabled: v })} disabled={locked}>Review before printing</Toggle>
          <Toggle checked={prefs.mirror} onChange={(v) => update({ mirror: v })}>Mirror preview</Toggle>
          <Toggle checked={prefs.mirrorExport} onChange={(v) => update({ mirrorExport: v })} disabled={locked}>Mirror prints too</Toggle>
        </div>
      </div>
    </details>
  );
}
