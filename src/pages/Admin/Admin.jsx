import "./admin.scss";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../../lib/supabese";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n";
import { AppIcon } from "../../components/AppIcon";
import { PageSkeleton } from "../../components/Skeleton";
import { ErrorState } from "../../components/EmptyState";
import { formatLongDate, parseDate } from "../../utils/date";
import { AdminUsers } from "./AdminUsers";

const PERIODS = [7, 30, 90];
const CHART_HEIGHT = 160;

// Voronka bosqichlari: har biri oldingisidan qanchasi o'tgani
const FUNNEL_STEPS = ["accounts", "with_flat", "created_flat", "sent_invite", "joined_by_invite"];

// Platforma egasi uchun: kim, qachon, qayerdan, qancha. raqamlar va foydalanuvchilar ro'yxati
export const Admin = () => {
  const { t, lang } = useI18n();
  const { isPlatformAdmin, loading: authLoading } = useAuth();
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    if (!isPlatformAdmin) return;

    let cancelled = false;

    setStats(null);

    supabase.rpc("admin_stats", { p_days: days }).then(({ data, error }) => {
      if (cancelled) return;

      if (error) {
        console.error(error);
        setError(error);
        return;
      }

      setError(null);
      setStats(data);
    });

    return () => {
      cancelled = true;
    };
  }, [days, isPlatformAdmin]);

  if (!authLoading && !isPlatformAdmin) return <Navigate to="/" replace />;

  if (error) {
    return (
      <div className="container pt-3">
        <ErrorState text={t("common.loadError")} />
      </div>
    );
  }

  if (!stats) return <PageSkeleton variant="control" />;

  const { totals, daily, sources, funnel, engagement } = stats;
  const maxDaily = Math.max(1, ...daily.map((day) => day.signups));
  const slot = 600 / daily.length;
  const barWidth = Math.max(2, slot * 0.7);
  const totalSources = sources.reduce((sum, item) => sum + item.count, 0) || 1;
  const dayLabel = (value) => formatLongDate(parseDate(value), lang);

  const tiles = [
    {
      key: "accounts",
      value: totals.accounts,
      hint: t("admin.newInPeriod", { count: totals.new_period }),
    },
    {
      key: "active7",
      value: totals.active_7,
      hint: t("admin.active30", { count: totals.active_30 }),
    },
    { key: "flats", value: totals.flats, hint: t("admin.residents", { count: totals.residents }) },
    {
      key: "done",
      value: engagement.done_period,
      hint: t("admin.swaps", { count: engagement.swaps_period }),
    },
  ];

  return (
    <div className="admin container py-3 py-md-4 text-start">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="admin__title d-flex align-items-center gap-2 m-0">
          <span className="admin__title-icon" aria-hidden="true">
            <AppIcon name="chart" />
          </span>
          {t("admin.title")}
        </h1>

        <div className="btn-group btn-group-sm" role="group" aria-label={t("admin.period")}>
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              className={`btn ${days === period ? "btn-primary" : "btn-outline-primary"}`}
              onClick={() => setDays(period)}
              aria-pressed={days === period}
            >
              {t("admin.days", { count: period })}
            </button>
          ))}
        </div>
      </div>

      {/* ASOSIY RAQAMLAR */}

      <div className="row g-3 mb-4">
        {tiles.map((tile) => (
          <div className="col-6 col-lg-3" key={tile.key}>
            <div className="admin__tile card border-0 shadow-sm h-100">
              <div className="card-body">
                <small className="text-muted d-block">{t(`admin.tiles.${tile.key}`)}</small>
                <span className="admin__number">{tile.value}</span>
                <small className="text-muted d-block">{tile.hint}</small>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* KUNLIK RO'YXATDAN O'TISHLAR (bitta qator; tafsilot - kursor ustida) */}

      <section className="admin__section card border-0 shadow-sm mb-4">
        <div className="card-body p-3 p-md-4">
          <h2 className="admin__section-title">{t("admin.signupsTitle")}</h2>

          <div className="admin__chart">
            <svg
              viewBox={`0 0 600 ${CHART_HEIGHT + 6}`}
              role="img"
              aria-label={t("admin.signupsTitle")}
              onMouseLeave={() => setHovered(null)}
            >
              <line
                className="admin__grid"
                x1="0"
                x2="600"
                y1={CHART_HEIGHT / 2}
                y2={CHART_HEIGHT / 2}
              />
              <line
                className="admin__baseline"
                x1="0"
                x2="600"
                y1={CHART_HEIGHT}
                y2={CHART_HEIGHT}
              />

              {daily.map((day, index) => {
                const height = (day.signups / maxDaily) * (CHART_HEIGHT - 8);
                const x = index * slot + (slot - barWidth) / 2;
                const radius = Math.min(3, barWidth / 2, height);

                return (
                  <g
                    key={day.day}
                    onMouseEnter={() => setHovered(index)}
                    onFocus={() => setHovered(index)}
                    onBlur={() => setHovered(null)}
                    tabIndex={0}
                    aria-label={`${dayLabel(day.day)}: ${day.signups}`}
                  >
                    <rect
                      x={index * slot}
                      y="0"
                      width={slot}
                      height={CHART_HEIGHT}
                      fill="transparent"
                    />

                    {day.signups > 0 && (
                      <path
                        className={`admin__bar ${hovered === index ? "active" : ""}`}
                        d={`M${x},${CHART_HEIGHT} V${CHART_HEIGHT - height + radius} q0,-${radius} ${radius},-${radius} H${x + barWidth - radius} q${radius},0 ${radius},${radius} V${CHART_HEIGHT} Z`}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="admin__axis d-flex justify-content-between">
              <small>{dayLabel(daily[0].day)}</small>
              <small>{dayLabel(daily[daily.length - 1].day)}</small>
            </div>

            {hovered !== null && (
              <div
                className="admin__tooltip"
                style={{ left: `${((hovered + 0.5) / daily.length) * 100}%` }}
                role="status"
              >
                <strong>{dayLabel(daily[hovered].day)}</strong>
                <span>{t("admin.tooltip.signups", { count: daily[hovered].signups })}</span>
                <span>{t("admin.tooltip.flats", { count: daily[hovered].flats })}</span>
                <span>{t("admin.tooltip.done", { count: daily[hovered].done })}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="row g-3">
        {/* REKLAMA MANBALARI */}

        <div className="col-12 col-lg-6">
          <section className="admin__section card border-0 shadow-sm h-100">
            <div className="card-body p-3 p-md-4">
              <h2 className="admin__section-title">{t("admin.sourcesTitle")}</h2>

              <ul className="admin__rows list-unstyled m-0">
                {sources.map((item) => {
                  const percent = Math.round((item.count / totalSources) * 100);

                  return (
                    <li key={item.source} className="admin__row">
                      <span className="admin__row-label">
                        {item.source === "direct" ? t("admin.direct") : item.source}
                      </span>
                      <span className="admin__row-bar" aria-hidden="true">
                        <span style={{ width: `${percent}%` }}></span>
                      </span>
                      <span className="admin__row-value">
                        {item.count} · {percent}%
                      </span>
                    </li>
                  );
                })}
              </ul>

              <small className="text-muted d-block mt-3">{t("admin.sourcesHint")}</small>
            </div>
          </section>
        </div>

        {/* VORONKA */}

        <div className="col-12 col-lg-6">
          <section className="admin__section card border-0 shadow-sm h-100">
            <div className="card-body p-3 p-md-4">
              <h2 className="admin__section-title">{t("admin.funnelTitle")}</h2>

              <ul className="admin__rows list-unstyled m-0">
                {FUNNEL_STEPS.map((step) => {
                  const percent = funnel.accounts
                    ? Math.round((funnel[step] / funnel.accounts) * 100)
                    : 0;

                  return (
                    <li key={step} className="admin__row">
                      <span className="admin__row-label">{t(`admin.funnel.${step}`)}</span>
                      <span className="admin__row-bar" aria-hidden="true">
                        <span style={{ width: `${percent}%` }}></span>
                      </span>
                      <span className="admin__row-value">
                        {funnel[step]} · {percent}%
                      </span>
                    </li>
                  );
                })}
              </ul>

              <small className="text-muted d-block mt-3">{t("admin.funnelHint")}</small>
            </div>
          </section>
        </div>
      </div>

      {/* FOYDALANUVCHILAR */}

      <AdminUsers />
    </div>
  );
};
