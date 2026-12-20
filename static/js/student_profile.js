const profileData = JSON.parse(document.getElementById('profile-data').textContent);
const featureColors={stress_level:'#d97706',anxiety_score:'#7c3aed',sleep_hours:'#0284c7',depression_score:'#0891b2',physical_activity:'#16a34a',study_hours_per_day:'#6b7280',risk_level:'#1a2340'};
function renderOverallTrend(){
 const table=document.getElementById('overallTrendChart'),head=table.querySelector('thead'),body=table.querySelector('tbody');
 const orders={study_hours_per_day:['Short','Normal','Long'],stress_level:['Normal','Moderate','Severe'],anxiety_score:['Normal','Moderate','Severe'],depression_score:['Normal','Moderate','Severe'],sleep_hours:['Short','Normal','Long'],physical_activity:['Low','Medium','High'],risk_level:['Low','Medium','High']};
 const header=document.createElement('tr'),featureHeading=document.createElement('th');featureHeading.scope='col';featureHeading.textContent='Feature';header.append(featureHeading);
 profileData.dates.forEach(date=>{const th=document.createElement('th');th.scope='col';th.textContent=date;header.append(th);});head.append(header);
 profileData.series.forEach(series=>{
  const tr=document.createElement('tr'),th=document.createElement('th');th.scope='row';th.textContent=series.label;tr.append(th);
  const values=series.values.map(String),order=orders[series.key],nums=values.map(Number),numeric=!order&&values.every(v=>v.trim()!==''&&Number.isFinite(Number(v))),min=numeric?Math.min(...nums):0,max=numeric?Math.max(...nums):1;
  values.forEach((value,i)=>{
   const td=document.createElement('td'),cell=document.createElement('span');cell.className='heat-cell';
   let level=0;if(order){const rank=order.indexOf(value);level=order.length<2?0:Math.round(Math.max(0,rank)*2/(order.length-1));}else if(numeric){level=max===min?1:Math.round((Number(value)-min)*2/(max-min));}
   cell.classList.add('heat-level-'+level);cell.textContent=numeric?String(Number(value)):value;cell.title=series.label+', '+profileData.dates[i]+': '+value;td.append(cell);tr.append(td);
  });
  body.append(tr);
 });
}
renderOverallTrend();
const categoryOrders = {risk_level:['Low','Medium','High'],stress_level:['Normal','Moderate','Severe'],anxiety_score:['Normal','Moderate','Severe'],depression_score:['Normal','Moderate','Severe'],sleep_hours:['Short','Normal','Long'],physical_activity:['Low','Medium','High']};
profileData.series.forEach((series,index)=>{
 const colors={stress_level:'#d97706',anxiety_score:'#7c3aed',sleep_hours:'#0284c7',depression_score:'#0891b2',physical_activity:'#16a34a',study_hours_per_day:'#6b7280',risk_level:'#1a2340'};
 const color=colors[series.key]||'#2863a5';
 document.getElementById(`trend-${index}`).closest('article').style.setProperty('--feature-color',color);
 const numeric=series.values.every(v=>v !== null && String(v).trim() !== '' && Number.isFinite(Number(v)));
 const categories=[...(categoryOrders[series.key]||[]),...new Set(series.values.map(String))].filter((v,i,a)=>a.indexOf(v)===i);
 if(typeof Chart==='undefined') return;
 const canvas=document.getElementById('trend-'+index),viewport=canvas.parentElement;
 const naturalWidth=Math.max(viewport.clientWidth,(profileData.dates.length-1)*76+110);
 canvas.width=naturalWidth;canvas.height=250;
 new Chart(canvas,{type:'line',data:{labels:profileData.dates,datasets:[{label:series.label,data:numeric?series.values.map(Number):series.values.map(String),borderColor:color,backgroundColor:color,pointRadius:4,tension:0}]},options:{responsive:false,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{ticks:{autoSkip:false,maxTicksLimit:profileData.dates.length,maxRotation:0,minRotation:0,callback:function(value,index){const parts=String(profileData.dates[index]||'').split(' ');return parts.length>=4?[parts[0]+' '+parts[1],parts[3]]:(profileData.dates[index]||'');}}},y:numeric?{type:'linear'}:{type:'category',labels:categories,reverse:true}}}});
});
const reviewButton=document.getElementById('reviewButton');
reviewButton.addEventListener('click',async()=>{
 const done=reviewButton.dataset.reviewed!=='true';reviewButton.disabled=true;
 try{const response=await fetch(`/student/${reviewButton.dataset.id}/reviewed`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({done})});if(!response.ok)throw new Error('Could not save review');const result=await response.json();if(!result.ok)throw new Error('Could not save review');location.reload();}
 catch(error){document.getElementById('reviewStatus').textContent='Could not save. Please retry.';reviewButton.disabled=false;}
});


async function loadTrendSummaries(){
 const status=document.getElementById('aiTrendStatus');
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),35000);
 try {
  const response=await fetch(status.dataset.url,{method:'POST',signal:controller.signal});
  if(!response.ok)throw new Error('Unavailable');
  const data=await response.json();
  if(!data.available || typeof data.overview!=='string' || !data.overview.trim() || !data.summaries || !profileData.series.every(s=>typeof data.summaries[s.key]==='string' && data.summaries[s.key].trim()))throw new Error('Unavailable');
  document.getElementById('overallSummaryText').textContent=data.overview;
  profileData.series.forEach((series,index)=>{
   document.getElementById(`trend-summary-${index}`).textContent=data.summaries[series.key];
   document.getElementById(`trend-label-${index}`).textContent='AI-generated summary · Gemini';
   document.getElementById(`trend-context-${index}`).textContent='Review alongside the recorded assessments and your professional judgement.';
  });
  status.textContent='Gemini summaries use assessment history without names or student IDs.';
 }catch(error){
  status.textContent='Gemini summaries are currently unavailable. Refresh the page to try again.';
  document.getElementById('overallSummaryLabel').textContent='Overview unavailable';
  document.getElementById('overallSummaryText').textContent='The chart is available, but Gemini could not generate an overall explanation.';
  profileData.series.forEach((series,index)=>{
   document.getElementById(`trend-label-${index}`).textContent='Summary unavailable';
   document.getElementById(`trend-summary-${index}`).textContent='An AI explanation could not be generated. The recorded assessment trend is shown above.';
   document.getElementById(`trend-context-${index}`).textContent='';
  });
 }finally{clearTimeout(timeout);}
}
if (document.getElementById('aiTrendStatus')) loadTrendSummaries();

async function loadSupportPlan(){
 const status=document.getElementById('planStatus');
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),35000);
 try {
  const response=await fetch(status.dataset.url,{signal:controller.signal});
  if(!response.ok)throw new Error('Unavailable');
  const data=await response.json();
  if(!data.available || typeof data.summary!=='string' || !Array.isArray(data.bullets) || !data.bullets.every(b=>typeof b==='string') || (!data.summary.trim()&&!data.bullets.length))throw new Error('Unavailable');
  document.getElementById('planSummary').textContent=data.summary;
  const list=document.getElementById('planActions');list.replaceChildren();
  data.bullets.forEach(text=>{const li=document.createElement('li');li.textContent=text;list.appendChild(li);});
  document.getElementById('geminiPlan').hidden=false;
  document.getElementById('planSource').hidden=false;
  status.textContent='Gemini-generated recommendations based on the latest assessment.';
 }catch(error){status.textContent='Showing built-in guidance while Gemini is unavailable.';document.getElementById('localPlan').hidden=false;}
 finally{clearTimeout(timeout);}
}
if (document.getElementById('planStatus')) loadSupportPlan();

document.querySelectorAll('.care-form').forEach(form=>{
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('[type="submit"]'),status=form.querySelector('.care-status');
  button.disabled=true;status.textContent='Saving…';
  try{
   const response=await fetch(form.action,{method:'POST',body:new FormData(form)});
   if(response.redirected)throw new Error('Your session has expired. Sign in again before saving.');
   const data=await response.json();
   if(!response.ok||!data.ok)throw new Error(data.error||'Could not save. Please try again.');
   location.hash=form.closest('section').id;location.reload();
  }catch(error){status.textContent=error.message;button.disabled=false;}
 });
});
