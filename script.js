const COLORS = ['#8b73b2','#e4a88d','#8fbea5','#e3c979','#89a8d5','#c58caf'];
const VARS = ['RLS_2025','HLS_2025','APS_7_12_2025','APS_13_15_2025','APS_16_18_2025','APS_19_23_2025'];
const LABELS = ['RLS','HLS','APS 7–12','APS 13–15','APS 16–18','APS 19–23'];
let dashboardData = null;
let charts = {};
const $ = id => document.getElementById(id);

function showToast(message){const el=$('toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800)}
function fmt(value,digits=2){return Number.isFinite(Number(value))?Number(value).toLocaleString('id-ID',{minimumFractionDigits:digits,maximumFractionDigits:digits}):'—'}
function rowsOf(value){if(Array.isArray(value))return value;if(value&&typeof value==='object')return Object.values(value);return []}
function getModel(method,k){return dashboardData?.models?.[method]?.[String(k)]||null}
function getEvaluation(method,k){return rowsOf(dashboardData?.evaluation).find(d=>d.Metode===method&&Number(d.k)===Number(k))||null}
function destroyChart(key){if(charts[key]){charts[key].destroy();delete charts[key]}}
function setEmpty(id,show){$(id).style.display=show?'grid':'none'}

function renderIndicator(){
  const desc=rowsOf(dashboardData?.descriptive);
  if(!desc.length){setEmpty('indicatorEmpty',true);return}
  setEmpty('indicatorEmpty',false);destroyChart('indicator');
  charts.indicator=new Chart($('indicatorChart'),{type:'bar',data:{labels:desc.map(d=>shortLabel(d.Variabel)),datasets:[{data:desc.map(d=>Number(d.Mean)),backgroundColor:COLORS,borderRadius:7,maxBarThickness:34}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`Rata-rata: ${fmt(c.raw,2)}`}}},scales:{x:{grid:{display:false},ticks:{font:{size:9},color:'#898296'}},y:{grid:{color:'#f1eef5'},ticks:{font:{size:9},color:'#aaa4b3'}}}}});
}
function shortLabel(v){const i=VARS.indexOf(v);return i>=0?LABELS[i]:v}
function renderCorrelation(){
  const matrix=dashboardData?.correlation;
  if(!matrix){$('correlationList').innerHTML='<div class="empty-state">Matriks korelasi belum tersedia di file ekspor R.</div>';return}
  const pairs=[];for(let i=0;i<VARS.length;i++)for(let j=i+1;j<VARS.length;j++){const val=Number(matrix[VARS[i]]?.[VARS[j]]??matrix[i]?.[j]);if(Number.isFinite(val))pairs.push({a:LABELS[i],b:LABELS[j],v:val})}
  pairs.sort((a,b)=>Math.abs(b.v)-Math.abs(a.v));$('correlationList').innerHTML=pairs.slice(0,8).map(p=>`<div class="corr-row"><span>${p.a} × ${p.b}</span><div class="corr-track"><div class="corr-fill" style="width:${Math.abs(p.v)*100}%"></div></div><b class="corr-value">${fmt(p.v,3)}</b></div>`).join('')||'<div class="empty-state">Format korelasi belum dikenali.</div>';
}

function numericValues(key){
  return (dashboardData?.data||[]).map(d=>Number(d[key])).filter(Number.isFinite).sort((a,b)=>a-b);
}
function quantile(sorted,p){
  if(!sorted.length)return NaN;
  const pos=(sorted.length-1)*p, lo=Math.floor(pos), hi=Math.ceil(pos);
  return sorted[lo]+(sorted[hi]-sorted[lo])*(pos-lo);
}
function renderDescriptive(){
  const desc=rowsOf(dashboardData?.descriptive);
  $('descriptiveTable').innerHTML=desc.map(d=>`<tr><td>${shortLabel(d.Variabel)}</td><td>${fmt(d.Mean,2)}</td><td>${fmt(d.Median,2)}</td><td>${fmt(d.SD,2)}</td><td>${fmt(d.Minimum,2)}</td><td>${fmt(d.Maksimum,2)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty-cell">Statistik deskriptif belum tersedia.</td></tr>';
}
function renderCorrelation(){
  const matrix=dashboardData?.correlation;
  if(!matrix){$('correlationList').innerHTML='<div class="empty-state">Matriks korelasi belum tersedia di file ekspor R.</div>';return}
  const head='<div class="heatmap-grid"><div class="heatmap-corner"></div>'+LABELS.map(x=>`<div class="heatmap-label">${x}</div>`).join('');
  const body=VARS.map((v,i)=>`<div class="heatmap-row-label">${LABELS[i]}</div>`+VARS.map((w,j)=>{
    const val=Number(matrix[v]?.[w]);
    if(!Number.isFinite(val))return '<div class="heat-cell">—</div>';
    const strength=Math.abs(val), bg=val>=0?`rgba(129,103,170,${.10+strength*.72})`:`rgba(220,145,120,${.10+strength*.72})`;
    const color=strength>.58?'#fff':'#625a70';
    return `<div class="heat-cell" style="background:${bg};color:${color}" title="${LABELS[i]} × ${LABELS[j]}: ${fmt(val,4)}">${fmt(val,2)}</div>`;
  }).join('')).join('');
  $('correlationList').innerHTML=head+body+'</div><div class="heatmap-note"><span><i class="heat-key positive"></i>Korelasi positif</span><span><i class="heat-key negative"></i>Korelasi negatif</span>Nilai mendekati 1 atau -1 menunjukkan hubungan linear yang lebih kuat.</div>';
}
function renderHistogram(){
  const key=$('histogramSelect').value, vals=numericValues(key);
  if(!vals.length){setEmpty('histogramEmpty',true);destroyChart('histogram');return}
  setEmpty('histogramEmpty',false);
  const min=vals[0],max=vals[vals.length-1],bins=Math.min(8,Math.max(5,Math.ceil(Math.sqrt(vals.length))));
  const width=(max-min||1)/bins, counts=Array(bins).fill(0), labels=[];
  vals.forEach(v=>{const idx=Math.min(bins-1,Math.floor((v-min)/width));counts[idx]++});
  for(let i=0;i<bins;i++){const a=min+i*width,b=i===bins-1?max:min+(i+1)*width;labels.push(`${fmt(a,1)}–${fmt(b,1)}`)}
  destroyChart('histogram');
  charts.histogram=new Chart($('histogramChart'),{type:'bar',data:{labels,datasets:[{data:counts,backgroundColor:'#a994c7',borderRadius:5,maxBarThickness:38}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.raw} provinsi`}}},scales:{x:{grid:{display:false},ticks:{font:{size:9},color:'#898296',maxRotation:0}},y:{beginAtZero:true,ticks:{precision:0,font:{size:9},color:'#aaa4b3'},grid:{color:'#f1eef5'},title:{display:true,text:'Frekuensi',font:{size:9}}}}}});
}
function renderBoxplots(){
  const html=VARS.map((key,i)=>{
    const vals=numericValues(key);if(!vals.length)return '';
    const min=vals[0],max=vals[vals.length-1],q1=quantile(vals,.25),med=quantile(vals,.5),q3=quantile(vals,.75),iqr=q3-q1;
    const lowFence=q1-1.5*iqr,highFence=q3+1.5*iqr;
    const low=vals.find(v=>v>=lowFence)??min,high=[...vals].reverse().find(v=>v<=highFence)??max;
    const outliers=vals.filter(v=>v<lowFence||v>highFence);
    const span=max-min||1, pos=v=>8+((v-min)/span)*84;
    return `<div class="boxplot-item"><div class="boxplot-title"><b>${LABELS[i]}</b><span>${fmt(min,1)} – ${fmt(max,1)}</span></div><div class="boxplot-track"><span class="box-whisker" style="left:${pos(low)}%;width:${Math.max(0,pos(high)-pos(low))}%"></span><span class="box-cap" style="left:${pos(low)}%"></span><span class="box-cap" style="left:${pos(high)}%"></span><span class="box-iqr" style="left:${pos(q1)}%;width:${Math.max(1,pos(q3)-pos(q1))}%"></span><span class="box-median" style="left:${pos(med)}%"></span>${outliers.map(v=>`<i class="box-outlier" style="left:${pos(v)}%" title="Outlier: ${fmt(v,2)}"></i>`).join('')}</div><div class="boxplot-stats"><span>Q1 ${fmt(q1,2)}</span><span>Median ${fmt(med,2)}</span><span>Q3 ${fmt(q3,2)}</span><span>${outliers.length} outlier</span></div></div>`;
  }).join('');
  $('boxplotGrid').innerHTML=html||'<div class="empty-state">Data boxplot belum tersedia.</div>';
}
function renderSilhouette(){
  const evals=rowsOf(dashboardData?.evaluation);if(!evals.length)return;
  destroyChart('silhouette');const ks=[2,3,4,5,6];
  const datasets=['K-Means','Fuzzy C-Means'].map((method,i)=>({label:method,data:ks.map(k=>{const r=getEvaluation(method,k);return r?Number(r.Silhouette):null}),borderColor:i===0?COLORS[0]:COLORS[1],backgroundColor:i===0?COLORS[0]:COLORS[1],tension:.3,spanGaps:false,pointRadius:4,pointHoverRadius:6,borderWidth:2}));
  charts.silhouette=new Chart($('silhouetteChart'),{type:'line',data:{labels:ks.map(k=>`k = ${k}`),datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,boxWidth:7,font:{size:10},color:'#827b90'}}},scales:{x:{grid:{display:false},ticks:{font:{size:10},color:'#8f899b'}},y:{min:0,max:1,grid:{color:'#f0edf4'},ticks:{font:{size:9},color:'#aaa4b3'}}}}});
}
function renderCluster(){
  const method=$('methodSelect').value,k=Number($('kSelect').value),model=getModel(method,k);$('clusterCountChip').textContent=`K = ${k}`;
  if(!model||!Array.isArray(model.assignments)){setEmpty('clusterEmpty',true);$('clusterLegend').innerHTML='';$('metricStack').innerHTML='<div class="empty-state">Belum ada hasil cluster untuk pilihan ini. Jalankan ekspor dari R terlebih dahulu.</div>';destroyChart('cluster');return}
  const counts={};model.assignments.forEach(a=>{const c=Number(a.cluster);counts[c]=(counts[c]||0)+1});const labels=Object.keys(counts).sort((a,b)=>Number(a)-Number(b));
  setEmpty('clusterEmpty',false);destroyChart('cluster');charts.cluster=new Chart($('clusterChart'),{type:'doughnut',data:{labels:labels.map(x=>`Cluster ${x}`),datasets:[{data:labels.map(x=>counts[x]),backgroundColor:labels.map((_,i)=>COLORS[i%COLORS.length]),borderWidth:4,borderColor:'#fff',hoverOffset:7}]},options:{responsive:true,maintainAspectRatio:false,cutout:'68%',plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.label}: ${c.raw} provinsi`}}}}});
  $('clusterLegend').innerHTML=labels.map((x,i)=>`<span class="legend-item"><i class="legend-dot" style="background:${COLORS[i%COLORS.length]}"></i>Cluster ${x} · ${counts[x]}</span>`).join('');
  const ev=getEvaluation(method,k);const metrics=method==='K-Means'?[['Silhouette',ev?.Silhouette,'Semakin tinggi semakin baik'],['SSE',ev?.SSE,'Semakin kecil semakin baik']]:[['Silhouette',ev?.Silhouette,'Berdasarkan label dominan'],['FPC',ev?.FPC,'Semakin tinggi semakin baik'],['Partition Entropy',ev?.PE,'Semakin rendah semakin baik'],['Xie–Beni Index',ev?.XB,'Semakin rendah semakin baik']];
  $('metricStack').innerHTML=metrics.map(m=>`<div class="metric-box"><span>${m[0]}</span><b>${m[1]===undefined||m[1]===null?'—':fmt(m[1],4)}</b><small>${m[2]}</small></div>`).join('');
}

// =====================================================
// CLUSTER PROFILIZATION
// =====================================================

function renderClusterProfiles() {
  const profiles = dashboardData?.profiles;

  // Fungsi untuk membuat isi tabel profilisasi
  function buildProfileRows(data) {
    if (!Array.isArray(data) || !data.length) {
      return `<tr>
        <td colspan="8" class="empty-cell">
          Data profilisasi belum tersedia.
        </td>
      </tr>`;
    }

    return data.map(item => `
      <tr>
        <td>
          <span class="cluster-pill">
            Cluster ${item.Cluster}
          </span>
        </td>
        <td>${item.Jumlah_Provinsi}</td>
        ${VARS.map(v => `<td>${fmt(item[v], 2)}</td>`).join('')}
      </tr>
    `).join('');
  }

  // Tabel profilisasi K-Means
  $('kmeansProfileTable').innerHTML =
    buildProfileRows(profiles?.KMeans);

  // Tabel profilisasi Fuzzy C-Means
  $('fcmProfileTable').innerHTML =
    buildProfileRows(profiles?.FCM);
}


function renderProvince(){
  const method = $('provinceMethod').value;
  const k = Number($('kSelect').value);
  const model = getModel(method, k);
  const q = $('provinceSearch').value.trim().toLowerCase();
  const filter = $('clusterFilter').value;

  if(!dashboardData?.data?.length || !model?.assignments){
    $('provinceTable').innerHTML = `
      <tr>
        <td colspan="9" class="empty-cell">
          Data provinsi dan hasil cluster belum dimuat.
        </td>
      </tr>`;
    $('tableCount').textContent = 'Menunggu data provinsi';
    return;
  }

  // Ambil daftar cluster berdasarkan metode yang dipilih
  const clusterIds = [
    ...new Set(model.assignments.map(a => String(a.cluster)))
  ].sort((a,b) => Number(a)-Number(b));

  // Perbarui pilihan filter cluster
  const currentFilter = filter;
  $('clusterFilter').innerHTML =
    '<option value="all">Semua cluster</option>' +
    clusterIds.map(c => `<option value="${c}">Cluster ${c}</option>`).join('');

  $('clusterFilter').value =
    clusterIds.includes(currentFilter) ? currentFilter : 'all';

  const activeFilter = $('clusterFilter').value;

  // Cocokkan data provinsi dengan hasil clustering
  const assign = new Map(
    model.assignments.map(a => [a.Provinsi, a])
  );

  // Filter berdasarkan nama provinsi dan cluster
  const filtered = dashboardData.data.filter(d => {
    const a = assign.get(d.provinsi);

    return a &&
      d.provinsi.toLowerCase().includes(q) &&
      (activeFilter === 'all' || String(a.cluster) === activeFilter);
  });

  // Tampilkan seluruh provinsi yang sesuai filter
  $('provinceTable').innerHTML = filtered.map(d => {
    const a = assign.get(d.provinsi);
    const vals = VARS.map(v => `<td>${fmt(d[v],2)}</td>`).join('');

    // Membership hanya ditampilkan untuk Fuzzy C-Means
    const membership = method === 'Fuzzy C-Means'
      ? fmt(a.membership, 3)
      : '—';

    return `
      <tr>
        <td>${escapeHtml(d.provinsi)}</td>
        <td>
          <span class="cluster-pill">Cluster ${a.cluster}</span>
        </td>
        ${vals}
        <td class="membership-cell">${membership}</td>
      </tr>`;
  }).join('') || `
    <tr>
      <td colspan="9" class="empty-cell">
        Tidak ada provinsi yang sesuai dengan pencarian.
      </td>
    </tr>`;

  $('tableCount').textContent =
    `Menampilkan ${filtered.length} dari ${dashboardData.data.length} provinsi`;
}

function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderAll(){renderIndicator();renderDescriptive();renderCorrelation();renderHistogram();renderBoxplots();renderSilhouette();renderCluster();renderClusterProfiles();renderProvince()}
async function loadData(){try{const res=await fetch('data/dashboard_data.json');if(!res.ok)throw new Error('File dashboard_data.json belum tersedia');dashboardData=await res.json();renderAll();showToast('Data hasil analisis berhasil dimuat.')}catch(err){console.info(err.message);renderSilhouette();renderCluster();renderProvince();}}

$('methodSelect').addEventListener('change', renderCluster);

$('kSelect').addEventListener('change', () => {
  renderCluster();
  renderProvince();
});

$('provinceMethod').addEventListener('change', renderProvince);
$('provinceSearch').addEventListener('input', renderProvince);
$('histogramSelect').addEventListener('change', renderHistogram);
$('clusterFilter').addEventListener('change', renderProvince);

$('menuButton').addEventListener('click', () => {
  $('sidebar').classList.toggle('open');
});

document.querySelectorAll('.nav-link').forEach(a=>a.addEventListener('click',()=>$('sidebar').classList.remove('open')));
loadData();
