import { Fragment, useEffect, useState } from "react";
import { supabase } from "../../lib/supabese";
import { useI18n } from "../../i18n";
import { AppIcon } from "../../components/AppIcon";
import { formatRelativeTime } from "../../utils/activity";

const PAGE_SIZE = 25;
const SORTS = ["created", "last_seen", "email"];

const formatDateTime = (value, lang) =>
  value
    ? new Date(value).toLocaleString(lang === "uz" ? "uz-UZ" : lang === "ru" ? "ru-RU" : "en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// Platforma paneli: barcha foydalanuvchilar (faqat platforma egasiga). Qidiruv, saralash, sahifalar
export const AdminUsers = () => {
  const { t, lang } = useI18n();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("created");
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState(null);

  // Yozish to'xtagach qidiriladi (har harfda so'rov yubormaslik uchun)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(0);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    supabase
      .rpc("admin_users", {
        p_search: query || null,
        p_sort: sort,
        p_limit: PAGE_SIZE,
        p_offset: page * PAGE_SIZE,
      })
      .then(({ data, error }) => {
        if (cancelled) return;

        if (error) {
          console.error(error);
          setData({ total: 0, rows: [], error: true });
          return;
        }

        setData(data);
      });

    return () => {
      cancelled = true;
    };
  }, [query, sort, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className="admin__section card border-0 shadow-sm mt-4">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h2 className="admin__section-title m-0">
            {t("admin.users.title")}
            {data && <span className="badge rounded-pill text-bg-primary ms-2">{data.total}</span>}
          </h2>

          <div className="d-flex flex-wrap gap-2">
            <input
              type="search"
              className="form-control form-control-sm admin__search"
              placeholder={t("admin.users.search")}
              aria-label={t("admin.users.search")}
              value={search}
              onChange={(evt) => setSearch(evt.target.value)}
            />

            <select
              className="form-select form-select-sm w-auto"
              value={sort}
              onChange={(evt) => {
                setSort(evt.target.value);
                setPage(0);
              }}
              aria-label={t("admin.users.sort")}
            >
              {SORTS.map((item) => (
                <option key={item} value={item}>
                  {t(`admin.users.sorts.${item}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!data && (
          <div className="text-center py-4">
            <span
              className="spinner-border spinner-border-sm text-primary"
              aria-hidden="true"
            ></span>
          </div>
        )}

        {data?.error && <p className="text-danger small m-0">{t("common.loadError")}</p>}

        {data && !data.error && (
          <div className="table-responsive">
            <table className="admin__users table align-middle m-0">
              <thead>
                <tr>
                  <th>{t("admin.users.user")}</th>
                  <th>{t("admin.users.signedUp")}</th>
                  <th>{t("admin.users.lastSeen")}</th>
                  <th>{t("admin.users.source")}</th>
                  <th>{t("admin.users.flats")}</th>
                </tr>
              </thead>

              <tbody>
                {data.rows.map((row) => {
                  const main = row.flats[0];
                  const isOpen = expanded === row.id;

                  return (
                    <Fragment key={row.id}>
                      <tr
                        className={`admin__user-row ${isOpen ? "open" : ""}`}
                        onClick={() => setExpanded(isOpen ? null : row.id)}
                      >
                        <td>
                          <span className="fw-semibold d-block">{main?.name || "—"}</span>
                          <small className="text-muted d-inline-flex align-items-center gap-1">
                            {row.email}
                            {!row.confirmed && (
                              <span
                                className="badge text-bg-warning"
                                title={t("admin.users.unconfirmed")}
                              >
                                !
                              </span>
                            )}
                          </small>
                        </td>
                        <td className="text-nowrap small">
                          {formatDateTime(row.created_at, lang)}
                        </td>
                        <td className="text-nowrap small">
                          {row.last_sign_in_at
                            ? formatRelativeTime(row.last_sign_in_at, lang)
                            : "—"}
                        </td>
                        <td>
                          <span className="badge text-bg-light border">
                            {row.source === "direct" ? t("admin.direct") : row.source}
                          </span>
                        </td>
                        <td className="small">
                          {row.flats.length ? (
                            row.flats
                              .map((item) => `${item.flat} (${t(`control.roles.${item.role}`)})`)
                              .join(", ")
                          ) : (
                            <span className="text-muted">{t("admin.users.noFlat")}</span>
                          )}
                        </td>
                      </tr>

                      {/* Batafsil: har bir uydagi ism, telefon, taxallus va qo'shilgan sana */}
                      {isOpen && (
                        <tr className="admin__user-details">
                          <td colSpan={5}>
                            <div className="row g-2 small">
                              <div className="col-12 col-md-4">
                                <span className="text-muted d-block">
                                  {t("admin.users.confirmed")}
                                </span>
                                {row.confirmed ? t("admin.users.yes") : t("admin.users.no")}
                              </div>
                              <div className="col-12 col-md-4">
                                <span className="text-muted d-block">
                                  {t("admin.users.lastSeen")}
                                </span>
                                {formatDateTime(row.last_sign_in_at, lang)}
                              </div>
                              <div className="col-12 col-md-4">
                                <span className="text-muted d-block">
                                  {t("admin.users.campaign")}
                                </span>
                                {row.campaign || "—"}
                              </div>

                              {row.flats.map((item) => (
                                <div className="col-12" key={`${item.flat}-${item.joined_at}`}>
                                  <div className="admin__flat-card">
                                    <AppIcon name="home" />
                                    <strong>{item.flat}</strong>
                                    <span className="badge text-bg-light border">
                                      {t(`control.roles.${item.role}`)}
                                    </span>
                                    <span>{item.name || "—"}</span>
                                    {item.phone && (
                                      <span className="d-inline-flex align-items-center gap-1">
                                        <AppIcon name="phone" /> {item.phone}
                                      </span>
                                    )}
                                    {item.nickname && <span>{item.nickname}</span>}
                                    <span className="text-muted">
                                      {t("admin.users.joined")}:{" "}
                                      {formatDateTime(item.joined_at, lang)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}

                {!data.rows.length && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      {t("admin.users.empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {data && pages > 1 && (
          <div className="d-flex align-items-center justify-content-end gap-2 mt-3">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setPage((value) => value - 1)}
              disabled={page === 0}
            >
              ‹
            </button>
            <small className="text-muted">
              {page + 1} / {pages}
            </small>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setPage((value) => value + 1)}
              disabled={page + 1 >= pages}
            >
              ›
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
