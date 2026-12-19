/* Dear Draw result alerts: loaded into the generated service worker with
 * importScripts. Shows a notification for each push and opens the result
 * page when it is tapped. Payloads never contain numbers (src/push/message.ts). */
/* eslint-disable no-undef */
(function () {
  function safePath(url) {
    return typeof url === "string" && url.charAt(0) === "/" && url.charAt(1) !== "/" && url.charAt(1) !== "\\" ? url : "/";
  }

  function toNotification(data) {
    var d = data && typeof data === "object" ? data : {};
    return {
      title: typeof d.title === "string" && d.title ? d.title.slice(0, 120) : "Dear Draw",
      options: {
        body: typeof d.body === "string" ? d.body.slice(0, 240) : "A new result is published.",
        tag: typeof d.tag === "string" ? d.tag.slice(0, 64) : undefined,
        icon: "/icons/icon-192.png",
        data: { url: safePath(d.url) }
      }
    };
  }

  self.addEventListener("push", function (event) {
    var data = null;
    try {
      data = event.data ? event.data.json() : null;
    } catch (e) {
      data = null;
    }
    var n = toNotification(data);
    event.waitUntil(self.registration.showNotification(n.title, n.options));
  });

  self.addEventListener("notificationclick", function (event) {
    event.notification.close();
    var path = safePath(event.notification.data && event.notification.data.url);
    var target = new URL(path, self.location.origin).href;
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          if (c.url.indexOf(self.location.origin) === 0 && "focus" in c) {
            return c.focus().then(function (focused) {
              return focused && "navigate" in focused ? focused.navigate(target) : focused;
            });
          }
        }
        return self.clients.openWindow(target);
      })
    );
  });

  self.__ddPush = { toNotification: toNotification, safePath: safePath };
})();
