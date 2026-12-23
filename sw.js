self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

function readContent(id) {
  return new Promise(resolve => {
    let settled = false;

    const done = value => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };

    const timeout = setTimeout(() => done(""), 3000);

    try {
      const open = indexedDB.open(
        "yurifa-notification-content-v1", 1
      );

      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains("content")) {
          open.result.createObjectStore("content");
        }
      };

      open.onerror = () => {
        clearTimeout(timeout);
        done("");
      };

      open.onsuccess = () => {
        const db = open.result;

        try {
          const tx = db.transaction("content", "readonly");
          const store = tx.objectStore("content");
          const flag = store.get("__details__");
          const text = store.get(id);

          tx.oncomplete = () => {
            clearTimeout(timeout);
            db.close();

            done(
              flag.result === false
                ? ""
                : String(text.result || "").slice(0, 150)
            );
          };

          tx.onerror = () => {
            clearTimeout(timeout);
            db.close();
            done("");
          };

        } catch {
          clearTimeout(timeout);
          db.close();
          done("");
        }
      };

    } catch {
      clearTimeout(timeout);
      done("");
    }
  });
}

self.addEventListener("push", event => {
  let id = "";

  try {
    id = event.data?.json()?.id || "";
  } catch {}

  event.waitUntil((async () => {
    const title = await readContent(id);

    await self.registration.showNotification(
      "IA-YuriFA 🩵",
      {
        body: title
          ? "Recuerda: " + title
          : "Tienes un recordatorio pendiente. Abre IA-YuriFA para verlo.",

        tag: id ? "yurifa-" + id : "yurifa-reminder",

        renotify: true,

        data: {
          url: new URL(
            "./?reminders=1",
            self.registration.scope
          ).href
        }
      }
    );
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();

  const url = new URL(
    "./?reminders=1",
    self.registration.scope
  ).href;

  event.waitUntil((async () => {
    const list = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    const client = list.find(
      c => c.url.startsWith(self.registration.scope)
    );

    if (client) {
      await client.focus();

      client.postMessage({
        type: "YFA_OPEN_REMINDERS"
      });

      return;
    }

    await self.clients.openWindow(url);
  })());
});
