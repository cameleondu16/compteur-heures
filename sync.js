/* Synchronisation multi-appareils via GitHub (depot prive compteur-heures-sync) */
const SYNC_OWNER = "cameleondu16";
const SYNC_REPO = "compteur-heures-sync";
const LS_TOKEN = "compteurHeures.githubToken";
const LS_LASTCHANGE = "compteurHeures.lastChange";
const LS_LASTSYNC = "compteurHeures.lastSync";
const SYNC_API = "https://api.github.com/repos/" + SYNC_OWNER + "/" + SYNC_REPO + "/contents/data.json";

function markChange() { try { localStorage.setItem(LS_LASTCHANGE, new Date().toISOString()); } catch (e) {} }
function ghHeaders(token) { return { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }; }

function saveToken() {
  const v = document.getElementById("fToken").value.trim();
  if (!v) { toast("Collez d'abord votre jeton GitHub"); return; }
  localStorage.setItem(LS_TOKEN, v);
  document.getElementById("fToken").value = "";
  updateSyncStatus();
  toast("Jeton enregistré sur cet appareil");
}
function clearToken() {
  localStorage.removeItem(LS_TOKEN);
  document.getElementById("fToken").value = "";
  updateSyncStatus();
  toast("Jeton effacé de cet appareil");
}
function updateSyncStatus() {
  const el = document.getElementById("syncStatus");
  if (!el) return;
  const has = !!localStorage.getItem(LS_TOKEN);
  const last = localStorage.getItem(LS_LASTSYNC);
  el.textContent = (has ? "Jeton : enregistré sur cet appareil" : "Jeton : non enregistré") +
    (last ? " · Dernière synchro : " + new Date(last).toLocaleString("fr-FR") : "");
}
async function ghGet(token) {
  const r = await fetch(SYNC_API, { headers: ghHeaders(token) });
  if (r.status === 404) return null;
  if (r.status === 401 || r.status === 403) throw new Error("jeton invalide ou sans accès au dépôt");
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function pushSync() {
  const token = localStorage.getItem(LS_TOKEN);
  if (!token) { toast("Enregistrez d'abord votre jeton GitHub"); return; }
  toast("Envoi en cours...");
  try {
    const remote = await ghGet(token);
    if (remote && remote.content) {
      try {
        const rd = JSON.parse(decodeURIComponent(escape(atob(remote.content.replace(/\s/g, "")))));
        const lc = localStorage.getItem(LS_LASTCHANGE);
        if (rd.updatedAt && lc && rd.updatedAt > lc) {
          if (!confirm("La version sur GitHub semble plus récente que celle de cet appareil.\nEnvoyer quand même (la version GitHub sera écrasée) ?")) return;
        }
      } catch (e) {}
    }
    const payload = { updatedAt: localStorage.getItem(LS_LASTCHANGE) || new Date().toISOString(), entries: entries };
    const body = { message: "Synchro compteur d'heures", content: btoa(unescape(encodeURIComponent(JSON.stringify(payload)))) };
    if (remote && remote.sha) body.sha = remote.sha;
    const r = await fetch(SYNC_API, { method: "PUT", headers: ghHeaders(token), body: JSON.stringify(body) });
    if (r.status === 401 || r.status === 403) throw new Error("jeton refusé (vérifiez le dépôt et la permission Contents: Read and write)");
    if (!r.ok) throw new Error("HTTP " + r.status);
    localStorage.setItem(LS_LASTSYNC, new Date().toISOString());
    updateSyncStatus();
    toast("Heures envoyées sur GitHub");
  } catch (e) { toast("Echec de l'envoi : " + e.message); }
}
async function pullSync() {
  const token = localStorage.getItem(LS_TOKEN);
  if (!token) { toast("Enregistrez d'abord votre jeton GitHub"); return; }
  toast("Récupération en cours...");
  try {
    const remote = await ghGet(token);
    if (!remote || !remote.content) { toast("Aucune sauvegarde sur GitHub pour l'instant"); return; }
    const data = JSON.parse(decodeURIComponent(escape(atob(remote.content.replace(/\s/g, "")))));
    if (!data || !Array.isArray(data.entries)) throw new Error("fichier invalide");
    const lc = localStorage.getItem(LS_LASTCHANGE);
    if (lc && (!data.updatedAt || lc > data.updatedAt)) {
      if (!confirm("Cet appareil a des changements plus récents que la version GitHub.\nRécupérer quand même (vos changements locaux non envoyés seront écrasés) ?")) return;
    }
    entries = data.entries;
    save();
    try { localStorage.setItem(LS_LASTCHANGE, data.updatedAt); } catch (e2) {}
    localStorage.setItem(LS_LASTSYNC, new Date().toISOString());
    updateSyncStatus();
    render();
    toast("Heures récupérées : " + entries.length + " créneaux");
  } catch (e) { toast("Echec de la récupération : " + e.message); }
}

/* Synchro automatique a l'ouverture : recuperation silencieuse si GitHub est plus recent,
   envoi automatique si cet appareil est plus recent */
async function autoSyncStart() {
  const token = localStorage.getItem(LS_TOKEN);
  if (!token) return;
  try {
    const remote = await ghGet(token);
    let data = null;
    if (remote && remote.content) {
      data = JSON.parse(decodeURIComponent(escape(atob(remote.content.replace(/\s/g, "")))));
      if (!data || !Array.isArray(data.entries)) return;
    }
    const lc = localStorage.getItem(LS_LASTCHANGE);
    // GitHub plus recent : recuperation silencieuse
    if (data && data.updatedAt && (!lc || data.updatedAt > lc)) {
      entries = data.entries;
      save();
      try { localStorage.setItem(LS_LASTCHANGE, data.updatedAt); } catch (e2) {}
      localStorage.setItem(LS_LASTSYNC, new Date().toISOString());
      updateSyncStatus();
      render();
      toast("Synchro auto : heures récupérées (" + entries.length + " créneaux)");
      return;
    }
    // Appareil plus recent (ou pas encore de sauvegarde sur GitHub) : envoi automatique
    if (lc && (!data || !data.updatedAt || lc > data.updatedAt)) {
      const payload = { updatedAt: lc, entries: entries };
      const body = { message: "Synchro auto compteur d'heures", content: btoa(unescape(encodeURIComponent(JSON.stringify(payload)))) };
      if (remote && remote.sha) body.sha = remote.sha;
      const r = await fetch(SYNC_API, { method: "PUT", headers: ghHeaders(token), body: JSON.stringify(body) });
      if (!r.ok) return; // silencieux : l'envoi manuel reste disponible
      localStorage.setItem(LS_LASTSYNC, new Date().toISOString());
      updateSyncStatus();
      toast("Synchro auto : heures envoyées sur GitHub");
    }
  } catch (e) { /* silencieux */ }
}
