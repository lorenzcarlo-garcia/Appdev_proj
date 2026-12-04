import {useState} from 'react';
import {CalendarDays,CalendarRange,Calendar} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import WeekPicker from '../../components/ui/WeekPicker';
import MonthPicker from '../../components/ui/MonthPicker';
import Button from '../../components/ui/Button';
import PdfDownloadButton from '../../components/reports/PdfDownloadButton';
import {downloadSummaryPdf} from '../../services/management';
import {todayInManila} from '../../utils/validation';

const toDate=text=>new Date(text+'T00:00:00Z');
const toText=date=>date.toISOString().slice(0,10);
const addDays=(text,days)=>toText(new Date(toDate(text).getTime()+days*86400000));
const monday=text=>addDays(text,-((toDate(text).getUTCDay()+6)%7));
const dayLabel=new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
const monthLabel=new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',month:'long',year:'numeric'});
const monthShort=new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',month:'short',year:'numeric'});
const types=[['week','Weekly',CalendarDays],['month','Monthly',CalendarRange],['year','Yearly',Calendar]];

export default function SummaryReportsPage(){
  const today=todayInManila(),thisYear=Number(today.slice(0,4));
  const thisMonday=monday(today);

  const [type,setType]=useState('month');

  // Week: custom range of 1–7 days.
  const [weekRange,setWeekRange]=useState({start:thisMonday,end:addDays(thisMonday,6)});

  // Month: custom range of 1–11 months (stored as 'YYYY-MM').
  const [monthRange,setMonthRange]=useState({start:today.slice(0,7),end:today.slice(0,7)});

  // Year: single year (unchanged).
  const [year,setYear]=useState(String(thisYear));

  const lastMonthYM=(()=>{const d=toDate(today.slice(0,8)+'01');d.setUTCMonth(d.getUTCMonth()-1);return toText(d).slice(0,7);})();

  // ── Validation ───────────────────────────────────────────────────
  const weekValid=!!(weekRange.start && weekRange.end && weekRange.end<=today);
  const monthValid=!!(monthRange.start && monthRange.end && monthRange.end<=today.slice(0,7));
  const valid=type==='week'?weekValid:type==='month'?monthValid:true;

  // ── API params ───────────────────────────────────────────────────
  const params=
    type==='week'  ? {period:'week',  start:weekRange.start,  end:weekRange.end}  :
    type==='month' ? {period:'month', start:monthRange.start, end:monthRange.end} :
                     {period:'year',  date:`${year}-01-01`};

  // ── Period description ───────────────────────────────────────────
  const description=!valid ? 'Choose a period that has already started.'
    : type==='week'
      ? weekRange.start===weekRange.end
        ? dayLabel.format(toDate(weekRange.start))
        : `${dayLabel.format(toDate(weekRange.start))} to ${dayLabel.format(toDate(weekRange.end))}`
    : type==='month'
      ? monthRange.start===monthRange.end
        ? monthLabel.format(toDate(monthRange.start+'-01'))
        : `${monthShort.format(toDate(monthRange.start+'-01'))} to ${monthShort.format(toDate(monthRange.end+'-01'))}`
    : `January to December ${year}`;

  // ── Quick picks ──────────────────────────────────────────────────
  const quick=[
    ['This week', ()=>{setType('week'); setWeekRange({start:thisMonday,end:addDays(thisMonday,6)});}],
    ['Last week', ()=>{setType('week'); const lm=addDays(thisMonday,-7); setWeekRange({start:lm,end:addDays(lm,6)});}],
    ['This month',()=>{setType('month');setMonthRange({start:today.slice(0,7),end:today.slice(0,7)});}],
    ['Last month',()=>{setType('month');setMonthRange({start:lastMonthYM,end:lastMonthYM});}],
    ['This year', ()=>{setType('year'); setYear(String(thisYear));}],
    ['Last year', ()=>{setType('year'); setYear(String(thisYear-1));}],
  ];

  return <>
    <PageHeader title="Summary reports"/>
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="panel space-y-6 p-5 sm:p-7">
        <fieldset><legend className="text-sm font-semibold">Report type</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">{types.map(([value,name,Icon])=><label key={value} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-sm font-semibold ${type===value?'border-brand bg-canvas text-brand-dark':'border-line'}`}>
            <input type="radio" name="summary-type" value={value} checked={type===value} onChange={()=>setType(value)} className="sr-only"/><Icon size={19} aria-hidden="true"/>{name}</label>)}</div>
        </fieldset>

        {type==='week' && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Select a date range <span className="font-normal text-muted">(up to 7 days)</span></p>
            <WeekPicker value={weekRange} onChange={setWeekRange} max={today}/>
          </div>
        )}

        {type==='month' && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Select a month range <span className="font-normal text-muted">(up to 11 months)</span></p>
            <MonthPicker value={monthRange} onChange={setMonthRange} max={today.slice(0,7)}/>
          </div>
        )}

        {type==='year' && <div className="space-y-2"><label className="block text-sm font-semibold" htmlFor="yr-select">Year</label><select id="yr-select" className="field-control" value={year} onChange={event=>setYear(event.target.value)}>{Array.from({length:6},(_,i)=>String(thisYear-i)).map(value=><option key={value}>{value}</option>)}</select></div>}

        <div className="flex flex-wrap gap-2" aria-label="Quick choices">{quick.map(([name,choose])=><Button key={name} variant="secondary" onClick={choose}>{name}</Button>)}</div>
        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm" aria-live="polite"><span className="text-muted">Period: </span><strong>{description}</strong></p>
          <PdfDownloadButton variant="primary" disabled={!valid} request={()=>downloadSummaryPdf(params)} fallbackName={`BantayLog-summary.pdf`}/>
        </div>
      </section>
      <p className="text-xs leading-6 text-muted">Summaries count non-cancelled reports by the date they were first submitted, in Philippine time, and list blotter numbers without names. Each download is recorded in the Activity log. For a period still in progress, the PDF states the time its figures were taken.</p>
    </div>
  </>;
}
