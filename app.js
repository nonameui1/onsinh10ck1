const data=window.QUIZ_DATA;
const $=s=>document.querySelector(s);
let list=[],index=0,mode='practice',answers={},checked={},examFinished=false;
const unit=$('#unit'),kind=$('#kind'),card=$('#questionCard'),shuffleControl=$('#shuffleQuestions');
let shuffleEnabled=false;
function shuffleArray(items){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
const units=[...new Set(data.map(q=>q.unit))];
unit.innerHTML='<option value="all">Tất cả bài học</option>'+units.map(u=>`<option value="${esc(u)}">${esc(u)}</option>`).join('');
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function rebuild(){list=data.filter(q=>(unit.value==='all'||q.unit===unit.value)&&(kind.value==='all'||q.type===kind.value));if(shuffleEnabled)list=shuffleArray(list);index=0;answers={};checked={};examFinished=false;render();}
unit.onchange=kind.onchange=rebuild;
shuffleControl.onchange=()=>{shuffleEnabled=shuffleControl.checked;rebuild();};
function current(){return list[index]}
function typeName(t){return t==='mc'?'TRẮC NGHIỆM':t==='tf'?'ĐÚNG – SAI':'TRẢ LỜI NGẮN'}
function render(){
 $('#total').textContent=list.length;$('#done').textContent=Object.keys(answers).length;$('#score').textContent=examFinished?`${getScore()}/${getMax()}`:'—';
 if(!list.length){card.innerHTML='<div class="empty">Không có câu hỏi phù hợp với bộ lọc.</div>';$('#counter').textContent='';$('#typeLabel').textContent='';$('#bar').style.width='0';return;}
 const q=current();$('#counter').textContent=`CÂU ${index+1} / ${list.length}`;$('#typeLabel').textContent=typeName(q.type);$('#bar').style.width=`${(index+1)/list.length*100}%`;
 let h=`<div class="unitname">${esc(q.unit)}</div><div class="qtitle">${esc(q.question)}</div>`;
 if(q.images?.length)h+=`<div class="qimages">${q.images.map(src=>`<img src="${src}" alt="Hình minh họa trong đề cương" data-zoom="${src}">`).join('')}</div>`;
 if(q.type==='mc'){
  h+='<div class="options">'+(q.options||[]).map(o=>`<label class="option ${answers[q.id]===o.key?'selected':''} ${showing(q)&&o.key===q.answer?'correct':''} ${showing(q)&&answers[q.id]===o.key&&o.key!==q.answer?'wrong':''}"><input type="radio" name="mc" value="${o.key}" ${answers[q.id]===o.key?'checked':''} ${mode==='exam'&&examFinished?'disabled':''}><span class="letter">${o.key}.</span><span>${esc(o.text)}</span></label>`).join('')+'</div>';
 }else if(q.type==='tf'){
  h+='<div class="statements">'+(q.statements||[]).map((s,i)=>`<div class="statement"><p><b>${String.fromCharCode(97+i)}.</b> ${esc(s.text)}</p><div class="choices">${['Đúng','Sai'].map(v=>`<button data-tf="${i}" data-value="${v==='Đúng'}" class="${answers[q.id]?.[i]=== (v==='Đúng')?'chosen':''} ${showing(q)&&s.answer===(v==='Đúng')?'correct':''} ${showing(q)&&answers[q.id]?.[i]=== (v==='Đúng')&&s.answer!==(v==='Đúng')?'wrong':''}" ${mode==='exam'&&examFinished?'disabled':''}>${v}</button>`).join('')}</div></div>`).join('')+'</div>';
 }else{
  h+=`<div class="short-answer"><input id="shortInput" placeholder="Nhập đáp án của bạn..." value="${esc(answers[q.id]||'')}" ${mode==='exam'&&examFinished?'disabled':''}>`;
  if(showing(q))h+=`<span class="feedback">${esc(q.answer||'Chưa có đáp án trong tài liệu')}</span>`;
  h+='</div>';
  if(q.details?.length)h+=`<details style="margin-top:18px;color:#60758a;font-size:12px"><summary>Xem nội dung / gợi ý trong đề cương</summary><p>${q.details.map(esc).join('<br>')}</p></details>`;
 }
 if(showing(q))h+=feedback(q);
 card.innerHTML=h;
 card.querySelectorAll('input[name=mc]').forEach(el=>el.onchange=()=>{answers[q.id]=el.value;render();});
 card.querySelectorAll('[data-tf]').forEach(el=>el.onclick=()=>{if(!answers[q.id])answers[q.id]={};answers[q.id][+el.dataset.tf]=el.dataset.value==='true';render();});
 const si=$('#shortInput');if(si)si.oninput=()=>{answers[q.id]=si.value;$('#done').textContent=Object.keys(answers).length;};
 card.querySelectorAll('[data-zoom]').forEach(el=>el.onclick=()=>openZoom(el.dataset.zoom));
 $('#prev').disabled=index===0;$('#next').textContent=index===list.length-1?'Hoàn tất →':'Câu tiếp →';
 $('#check').style.display=mode==='practice'?'inline-block':'none';
 $('#done').textContent=Object.keys(answers).length;
}
function showing(q){return mode==='practice'&&!!checked[q.id]||mode==='exam'&&examFinished}
function feedback(q){
 if(q.type==='mc'){if(!q.answer)return '<div class="feedback">Tài liệu không đánh dấu đáp án cho câu này, nên câu sẽ không được tính điểm.</div>';return `<div class="feedback ${answers[q.id]===q.answer?'good':'bad'}">${answers[q.id]===q.answer?'Chính xác!':'Chưa chính xác.'} Đáp án theo phần gạch chân: <b>${q.answer}</b>.</div>`;}
 if(q.type==='tf'){let right=(q.statements||[]).filter((s,i)=>answers[q.id]?.[i]===s.answer).length;return `<div class="feedback ${right===q.statements.length?'good':'bad'}">Bạn đúng ${right}/${q.statements.length} ý. Đáp án theo phần gạch chân: ${(q.statements||[]).map(s=>s.answer?'Đ':'S').join(' – ')}.</div>`;}
 return `<div class="feedback">Đáp án trong tài liệu: <b>${esc(q.answer||'Chưa ghi đáp án')}</b>.</div>`;
}
function check(){const q=current();if(!q)return;checked[q.id]=true;render();}
function norm(s){return String(s??'').toLowerCase().replace(/\\s+/g,'').replace(/[.,;:()]/g,'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');}
function shortExpected(s){return String(s??'').trim().split('(')[0].trim().replace(/[.。]$/,'');}
function getMax(){return list.reduce((n,q)=>n+(q.type==='mc'?(q.answer?1:0):q.type==='tf'?(q.statements?.length||0):q.answer?1:0),0)}
function getScore(){return list.reduce((n,q)=>{let a=answers[q.id];if(q.type==='mc')return n+(q.answer&&a===q.answer?1:0);if(q.type==='tf')return n+(q.statements||[]).filter((s,i)=>a?.[i]===s.answer).length;return n+(q.answer&&norm(a)===norm(shortExpected(q.answer))?1:0)},0)}
$('#check').onclick=check;
$('#prev').onclick=()=>{if(index>0){index--;render();}};
$('#next').onclick=()=>{if(index<list.length-1){index++;render();}else if(mode==='exam'&&!examFinished){examFinished=true;render();alert(`Bạn đạt ${getScore()}/${getMax()} điểm.`)}else{index=0;render();}};
$('#practice').onclick=()=>setMode('practice');$('#exam').onclick=()=>setMode('exam');
function setMode(m){mode=m;examFinished=false;checked={};answers={};$('#practice').classList.toggle('active',m==='practice');$('#exam').classList.toggle('active',m==='exam');$('#check').style.display=m==='practice'?'inline-block':'none';render();}
function openZoom(src){const z=document.createElement('div');z.className='lightbox show';z.innerHTML=`<button aria-label="Đóng">×</button><img src="${src}" alt="Hình phóng to">`;z.onclick=()=>z.remove();document.body.appendChild(z);}
rebuild();
