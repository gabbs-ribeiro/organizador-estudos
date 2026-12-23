import { addDays, iso, weekStart } from './util.js'
export const dateObject = date => new Date(date+'T12:00:00')
export const shiftDate = (date,days) => iso(addDays(dateObject(date),days))
// Use calendar dates at UTC midnight to avoid DST influencing the week calculation.
export function planningWeekOffset(date, now=new Date()){
  const target=iso(weekStart(dateObject(date))), current=iso(weekStart(now))
  return Math.round((Date.parse(target)-Date.parse(current))/604800000)
}
export function taskFromPlan(form, date){
  const title=String(form.title||'').trim(), minutes=Number(form.minutes)
  if(!title)throw Error('Informe o título da tarefa.')
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||iso(dateObject(date))!==date)throw Error('Selecione uma data válida.')
  if(form.minutes===''||!Number.isInteger(minutes)||minutes<0||minutes>1440)throw Error('Informe a duração entre 0 e 1440 minutos.')
  const time=String(form.time||'')
  if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Informe um horário válido.')
  return {title,task_date:date,category:form.category,est_minutes:minutes,start_time:time||null,description:String(form.description||'').trim()||null}
}
