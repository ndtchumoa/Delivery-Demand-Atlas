"""Generate and independently check report tables/figures using committed evidence.

Run from any directory with Python 3.12+; no third-party dependencies.
Does not change analysis CSVs, notebooks or Atlas data.
"""
from collections import Counter, defaultdict
from datetime import date, timedelta
from fractions import Fraction
from itertools import combinations
from pathlib import Path
from statistics import median, stdev
import csv
import json
import math


REPORT = Path(__file__).resolve().parent
ROOT = REPORT.parent
OUT = REPORT / "generated"
OUT.mkdir(exist_ok=True)
REGIONS = (31, 53, 129, 165)
WEEKDAYS = ("T2", "T3", "T4", "T5", "T6", "T7", "CN")
PERIODS = {"full": (date(2022, 5, 12), date(2022, 10, 28)),
           "stable": (date(2022, 6, 27), date(2022, 10, 2))}
LABELS = {"full": "Toàn kỳ", "stable": "Cửa sổ đối chiếu"}
F = Fraction


def read_csv(name):
    with (ROOT / "outputs" / "analysis" / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write(name, lines):
    (OUT / name).write_text("\n".join(lines) + "\n", encoding="utf-8")


def days(period):
    start, end = PERIODS[period]
    return [start + timedelta(days=i) for i in range((end-start).days+1)]


def num(value, digits=None, signed=False):
    """Report notation: decimal comma, fixed precision where requested."""
    if digits is None:
        value = float(value)
        s = f"{value:.6f}".rstrip("0").rstrip(".")
    else:
        s = f"{float(value):.{digits}f}"
    if signed and float(value) > 0:
        s = "+" + s
    return s.replace(".", ",")


def line(*cells):
    return " & ".join(map(str, cells)) + r" \\"


def close(csv_value, actual, message):
    assert abs(float(csv_value) - float(actual)) <= 0.000000501, message


def sample_quartile(values, k):
    ordered = sorted(values)
    n = len(ordered)
    rank = min(F(n), max(F(1), F(k*(n+1), 4)))
    return F(ordered[math.floor(rank)-1]+ordered[math.ceil(rank)-1], 2)


def components(values):
    n = len(values)
    x, y = zip(*values)
    sx, sy = sum(x), sum(y)
    sx2, sy2 = sum(v*v for v in x), sum(v*v for v in y)
    sxy0 = sum(a*b for a, b in values)
    sxy = sxy0 - F(sx*sy, n)
    sxx = sx2 - F(sx*sx, n)
    sst = sy2 - F(sy*sy, n)
    r = float(sxy)/math.sqrt(float(sxx*sst))
    return dict(n=n, sx=sx, sy=sy, sx2=sx2, sy2=sy2, sxy0=sxy0,
                xbar=F(sx, n), ybar=F(sy, n), sxy=sxy, sxx=sxx, sst=sst, r=r)


raw_count = Counter()
couriers = defaultdict(set)
orders = set()
with (ROOT / "data" / "raw" / "delivery_jl.csv").open(encoding="utf-8-sig", newline="") as f:
    for row in csv.DictReader(f):
        day = date.fromisoformat("2022-"+row["accept_time"][:5])
        assert day.strftime("%m%d") == row["ds"].zfill(4)
        assert row["order_id"] not in orders
        assert row["order_id"] and row["courier_id"]
        orders.add(row["order_id"])
        raw_count[int(row["region_id"]), day] += 1
        couriers[day].add(row["courier_id"])

panel = {}
for row in read_csv("regional_daily_demand.csv"):
    region, day = int(row["region_id"]), date.fromisoformat(row["ds_date"])
    assert (region, day) not in panel
    observed = day in couriers
    demand = int(row["demand"]) if row["demand"] else None
    assert demand == (raw_count[region, day] if observed else None)
    assert (row["city_observed"] == "True") == observed
    assert (row["zero_assumed"] == "True") == (observed and demand == 0)
    panel[region, day] = demand
assert len(orders) == 31415 and len(panel) == 680
assert len(couriers) == 163 and sum(v is None for v in panel.values()) == 28
assert sum(v == 0 for v in panel.values()) == 38

summary = {(r["period"], int(r["region_id"])): r for r in read_csv("regional_summary.csv")}
weekday = {(r["period"], int(r["region_id"]), int(r["weekday"])): r
           for r in read_csv("regional_weekday_summary.csv")}
deviations = {(r["period"], int(r["region_id"]), date.fromisoformat(r["ds_date"])): r
              for r in read_csv("regional_daily_deviations.csv")}
corr = {(r["period"], int(r["region_a"]), int(r["region_b"])): r
        for r in read_csv("regional_weekday_correlations.csv")}
assert (len(summary), len(weekday), len(deviations), len(corr)) == (8, 56, 1072, 12)


def check_group(csv_row, dates, region):
    values = [panel[region, d] for d in dates if panel[region, d] is not None]
    n = len(values)
    q1, q3 = sample_quartile(values, 1), sample_quartile(values, 3)
    expected = dict(calendar_days=len(dates), observed_days=n, orders=sum(values),
                    daily_mean=F(sum(values), n), daily_median=median(values),
                    daily_q1=q1, daily_q3=q3, daily_iqr=q3-q1,
                    daily_std=stdev(values), zero_days=values.count(0))
    for key, actual in expected.items():
        close(csv_row[key], actual, (region, key, csv_row[key], actual))


atlas_profiles = json.loads((ROOT/"demo/data/regional_profiles.json").read_text(encoding="utf-8"))
atlas_corr = json.loads((ROOT/"demo/data/regional_correlations.json").read_text(encoding="utf-8"))
exact = {}
for period in PERIODS:
    dates = days(period)
    n = 163 if period == "full" else 98
    for region in REGIONS:
        check_group(summary[period, region], dates, region)
        profile = atlas_profiles["periods"][period]["regions"][str(region)]
        for w in range(7):
            group = weekday[period, region, w]
            check_group(group, [d for d in dates if d.weekday() == w], region)
            exported = profile["weekdays"][w]
            for k, v in exported.items():
                assert float(group[k]) == v, (period, region, w, k)
        for d, exported in zip(dates, profile["daily"], strict=True):
            row = deviations[period, region, d]
            v = panel[region, d]
            m = F(weekday[period, region, d.weekday()]["daily_median"])
            assert int(row["weekday"]) == d.weekday() and F(row["weekday_median"]) == m
            assert exported["date"] == d.isoformat()
            assert exported["demand"] == v and exported["weekday_median"] == float(m)
            assert (row["demand"] == "") == (v is None)
            assert (row["deviation"] == "") == (v is None)
            assert exported["city_observed"] == (v is not None)
            assert exported["zero_assumed"] == (v == 0)
            if v is not None:
                assert F(row["deviation"]) == v-m
                assert exported["deviation"] == float(v-m)
            else:
                assert exported["deviation"] is None
    for a, b in combinations(REGIONS, 2):
        common = [d for d in dates if panel[a, d] is not None and panel[b, d] is not None]
        assert len(common) == n
        raw = components([(panel[a, d], panel[b, d]) for d in common])
        adj = components([(F(deviations[period, a, d]["deviation"]),
                           F(deviations[period, b, d]["deviation"])) for d in common])
        row = corr[period, a, b]
        assert int(row["paired_days"]) == n and row["raw_status"] == row["adjusted_status"] == "ok"
        for column, value in [("pearson_raw", raw["r"]), ("pearson_adjusted", adj["r"]),
                               ("delta_r", adj["r"]-raw["r"])]:
            close(row[column], value, (period, a, b, column))
        exported = next(r for r in atlas_corr["periods"][period]["pairs"]
                        if (r["region_a"], r["region_b"]) == (a, b))
        assert exported["paired_days"] == n
        for col in ("pearson_raw", "pearson_adjusted", "delta_r"):
            assert exported[col] == float(row[col])
        exact[period, a, b] = (raw, adj)

assert max(abs(float(r["delta_r"])) for r in corr.values()) < 0.012

# Region summary and two compact 4 by 7 profiles.  The data in the generated
# tables are the CSV values, after the independent reconciliation above.
summary_rows = []
for period in PERIODS:
    for region in REGIONS:
        r = summary[period, region]
        summary_rows.append(line(LABELS[period] if region == 31 else "", region,
                                 r["observed_days"], r["orders"], num(r["daily_mean"], 2),
                                 num(r["daily_median"]), num(r["daily_iqr"]), r["zero_days"]))
    if period == "full": summary_rows.append(r"\midrule")
write("region_summary.tex", summary_rows)

for period in PERIODS:
    rows = []
    for w in range(7):
        cells = []
        for region in REGIONS:
            r = weekday[period, region, w]
            mean_tex = num(r['daily_mean'], 2).replace(",", "{,}")
            median_tex = num(r['daily_median']).replace(",", "{,}")
            cells.append(r"\shortstack[l]{" + rf"$\bar{{x}}={mean_tex}$; $q_2={median_tex}$"
                         + r"\\{" + f"[{num(r['daily_q1'])}; {num(r['daily_q3'])}]" + "}"
                         + r"\\" + f"IQR {num(r['daily_iqr'])}; $n={r['observed_days']}$" + "}")
        rows.append(line(WEEKDAYS[w], *cells))
        if w != 6: rows.append(r"\addlinespace[3pt]")
    write(f"weekday_{period}.tex", rows)

# Hollow marks and distinct stroke symbols remain distinguishable even at coincident medians.
styles = ("ReportAccent,solid,mark=o,mark size=2.75pt",
          "ReportTerracotta,dashed,mark=square",
          "ReportOchre,dotted,mark=+,mark size=2.15pt",
          "ReportUmber,dashdotted,mark=x")
chart = [r"\begin{tikzpicture}", r"\begin{groupplot}[group style={group size=2 by 1,horizontal sep=1.15cm},",
         r"width=0.46\textwidth,height=6.4cm, xmin=-0.3,xmax=6.3,ymin=0,ymax=100,",
         r"xtick={0,1,2,3,4,5,6},xticklabels={T2,T3,T4,T5,T6,T7,CN},",
         r"grid=major,grid style={black!12},tick label style={font=\scriptsize},",
         r"title style={font=\small\bfseries},ylabel style={font=\small},",
         r"every axis plot/.append style={thick,mark size=2.35pt,mark options={solid,line width=0.8pt}}]"]
for period in PERIODS:
    # Shared scale and one legend centered under both panels.
    extra = (r",ylabel={Trung vị (đơn/ngày)},legend to name=weekdayProfileLegend,"
             r"legend style={legend columns=4,font=\small,draw=none,"
             r"/tikz/every even column/.append style={column sep=10pt}}"
             if period == "full" else "")
    chart.append(r"\nextgroupplot[title={" + LABELS[period] + "}" + extra + "]")
    for region, style in zip(REGIONS, styles):
        points = " ".join(f"({w},{float(weekday[period,region,w]['daily_median'])})" for w in range(7))
        chart.append(r"\addplot["+style+"] coordinates {"+points+"};")
        if period == "full":
            chart.append(r"\addlegendentry{Vùng " + str(region) + "}")
chart += [r"\end{groupplot}", r"\end{tikzpicture}", r"\par\vspace{2mm}",
          r"\pgfplotslegendfromname{weekdayProfileLegend}\par"]
write("weekday_profile_chart.tex", chart)

rows, precision = [], []
for a, b in combinations(REGIONS,2):
    f, s = corr["full",a,b], corr["stable",a,b]
    rows.append(line(f"{a}--{b}", *(num(f[k],4,k=="delta_r") for k in ("pearson_raw","pearson_adjusted","delta_r")),
                     *(num(s[k],4,k=="delta_r") for k in ("pearson_raw","pearson_adjusted","delta_r"))))
for period in PERIODS:
    for a, b in combinations(REGIONS,2):
        r = corr[period,a,b]
        precision.append(line(LABELS[period] if (a,b)==(31,53) else "", f"{a}--{b}", r["paired_days"],
                              num(r["pearson_raw"],6),num(r["pearson_adjusted"],6),num(r["delta_r"],6,True)))
    if period == "full": precision.append(r"\midrule")
write("pearson_comparison.tex", rows)
write("pearson_precision.tex", precision)

# One fixed diverging [-1,1] scale: ochre (-1), white (0), red-brown (+1).
for period in PERIODS:
    matrices = []
    for column, title in (("pearson_raw","Số đơn gốc"),("pearson_adjusted","Sau điều chỉnh")):
        matrices.extend([r"\begin{minipage}{0.48\textwidth}\centering", r"\textbf{"+title+r"}\par\smallskip",
                         r"\begin{tikzpicture}[x=1.60cm,y=-1.60cm,font=\small]"])
        for i, a in enumerate(REGIONS):
            matrices.append(rf"\node[anchor=east] at (-0.06,{i+0.5}) {{{a}}};")
            matrices.append(rf"\node[anchor=south] at ({i+0.5},-0.05) {{{a}}};")
            for j,b in enumerate(REGIONS):
                r = 1.0 if a==b else float(corr[period,min(a,b),max(a,b)][column])
                shade = round(abs(r)*100)
                base = "ReportAccent" if r >= 0 else "ReportOchre"
                color = "white" if r >= 0 and shade >= 77 else "black"
                matrices.append(rf"\draw[white,line width=0.55pt,fill={base}!{shade}] ({j},{i}) rectangle ({j+1},{i+1});")
                matrices.append(rf"\node[text={color}] at ({j+0.5},{i+0.5}) {{{num(r,4)}}};")
        matrices.extend([r"\end{tikzpicture}", r"\end{minipage}"])
        if column == "pearson_raw": matrices.append(r"\hfill")
    write(f"pearson_matrix_{period}.tex", matrices)

sensitivity = []
for a,b in combinations(REGIONS,2):
    f,s = corr["full",a,b],corr["stable",a,b]
    dr = F(s["pearson_raw"])-F(f["pearson_raw"])
    da = F(s["pearson_adjusted"])-F(f["pearson_adjusted"])
    sensitivity.append(line(f"{a}--{b}",num(f["pearson_adjusted"],4),num(s["pearson_adjusted"],4),
                            num(dr,4,True),num(da,4,True)))
write("sensitivity.tex", sensitivity)

# Notebook-equivalent coverage plot: overall order counts and unique couriers
# per day, missing days break the line; shaded days are exactly the 98-day window.
dates = days("full")
start = (PERIODS["stable"][0]-dates[0]).days
end = (PERIODS["stable"][1]-dates[0]).days
totals = {d: sum(raw_count[r,d] for r in REGIONS) for d in couriers}
ticks = [0, 31, 61, 92, 123, 153, 169]
chart = [r"\begin{tikzpicture}",r"\begin{groupplot}[group style={group size=1 by 2,vertical sep=0.9cm},",
         r"width=0.93\textwidth,height=5.1cm,xmin=0,xmax=169,ymin=0,",
         r"xtick={"+",".join(map(str,ticks))+"},",
         r"xticklabels={"+",".join(dates[i].strftime("%d/%m") for i in ticks)+"},",
         r"unbounded coords=jump,tick label style={font=\scriptsize},ylabel style={font=\small},grid=major,grid style={black!10}]"]
for vals,label in ((totals,"Số đơn"),({d:len(couriers[d]) for d in couriers},"Người giao có bản ghi")):
    ymax = math.ceil(max(vals.values())/10)*10
    chart.append(r"\nextgroupplot[ymax="+str(ymax)+",ylabel={"+label+"}]")
    chart.append(rf"\addplot[draw=none,fill=ReportAccent!10,forget plot] coordinates {{({start},0) ({start},{ymax}) ({end},{ymax}) ({end},0)}} \closedcycle;")
    chart.append(r"\addplot[ReportAccent,thick,no marks] coordinates {"+" ".join(f"({i},{vals.get(d,'nan')})" for i,d in enumerate(dates))+"};")
chart.extend([r"\end{groupplot}",r"\end{tikzpicture}"])
write("coverage_chart.tex",chart)
coverage_rows=[]
for title, ds in (("Toàn kỳ",dates),("Cửa sổ đối chiếu",days("stable")),
                  ("Ngoài cửa sổ",[d for d in dates if d not in days("stable")])):
    observed=[d for d in ds if d in couriers]
    n=len(observed)
    coverage_rows.append(line(title,len(ds),n,sum(totals[d] for d in observed),
                              num(F(sum(totals[d] for d in observed),n),2),
                              num(F(sum(len(couriers[d]) for d in observed),n),2)))
write("coverage_summary.tex",coverage_rows)

# Manual examples: sorted region 53 Mondays and every common date for Pearson.
mondays = [d for d in days("full") if d.weekday()==0 and panel[53,d] is not None]
values = sorted(panel[53,d] for d in mondays)
assert len(values)==22 and sum(values)==1413
write("manual_monday_dates.tex",[line(a.strftime("%d/%m"),panel[53,a],b.strftime("%d/%m"),panel[53,b])
                                  for a,b in zip(mondays[:11],mondays[11:],strict=True)])
write("manual_monday_sorted.tex", [",\\ ".join(map(str,values[:11]))+r",\\", ",\\ ".join(map(str,values[11:]))])
print("Region 53 Mondays sorted:", values)
pair_days = days("stable")
pair_rows=[]
for i,d in enumerate(pair_days,1):
    x,y=panel[31,d],panel[165,d]
    mx=F(deviations["stable",31,d]["weekday_median"])
    my=F(deviations["stable",165,d]["weekday_median"])
    pair_rows.append(line(i,d.strftime("%d/%m"),WEEKDAYS[d.weekday()],x,y,num(mx),num(my),num(x-mx),num(y-my)))
assert len(pair_rows)==98
write("manual_pair_days.tex",pair_rows)
raw,adj=exact["stable",31,165]
keys=[(r"$\sum_i x_i$","sx",None),(r"$\sum_i y_i$","sy",None),
      (r"$\sum_i x_i^2$","sx2",None),(r"$\sum_i y_i^2$","sy2",None),
      (r"$\sum_i x_i y_i$","sxy0",None),(r"$\bar{x}$","xbar",6),
      (r"$\bar{y}$","ybar",6),(r"$S_{xy}$","sxy",6),(r"$S_{xx}$","sxx",6),
      ("$SST$","sst",6),("$r$","r",6)]
write("manual_pair_components.tex",[line(label,num(raw[key],digits),num(adj[key],digits)) for label,key,digits in keys])
for label, val in (("raw",raw),("adjusted",adj)):
    print(label, {k: str(v) if isinstance(v,F) else v for k,v in val.items()})
print("Coverage rows:", ascii(coverage_rows))
print("PASS: raw CSV -> 680 panel rows, 8 region groups, 56 weekday groups, 1072 deviations, 12 Pearson pairs, and Atlas profile/Pearson exports.")
