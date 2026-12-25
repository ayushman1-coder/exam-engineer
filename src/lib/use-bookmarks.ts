"use client";

import { useCallback, useEffect, useState } from "react";
import { deviceBookmarks, setDeviceBookmark, type DeviceBookmark } from "./attempt-state";
import { apiGet } from "./client-api";

/** Bookmarked JEE Main questions from this browser, plus any that the server keeps. */
export function useBookmarks() {
  const [items, setItems] = useState<DeviceBookmark[] | null>(null);
  useEffect(() => {
    const local = deviceBookmarks();
    apiGet<{ bookmarks?: DeviceBookmark[] }>("/api/bookmarks")
      .then((d) => {
        const known = new Set(local.map((b) => b.id));
        setItems([...local, ...(d.bookmarks || []).filter((b) => !known.has(b.id))]);
      })
      .catch(() => setItems(local));
  }, []);
  const remove = useCallback(async (item: DeviceBookmark) => {
    setDeviceBookmark(item, false);
    setItems((all) => all?.filter((b) => b.id !== item.id) || null);
    await fetch("/api/bookmarks", {
      method: "DELETE",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: item.id }),
    }).catch(() => undefined);
  }, []);
  return { items, remove };
}
