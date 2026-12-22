import {ficha,evaluar,comparar} from "./motor.mjs";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const ej = window.RUE_SIM.EJERCICIOS.find(e=>e.id===params.get("ej"));
if (!ej) location.replace("../aula/#/planos");
else iniciar(ej);

function iniciar(ej) {
  const modo = ["examen","practica"].includes(params.get("modo")) ? params.get("modo") : "guia";
  const examen = modo==="examen";
  const sesion = ()=>sessionStorage.getItem("rue_sim_actual");
  const origen = sessionStorage.getItem("rue_sim_enlace") || history.state?.cuenta;
  const cuenta = origen && origen===sesion() ? origen : "invitado";
  history.replaceState({cuenta},"");
  sessionStorage.removeItem("rue_sim_enlace");
  const key = "rue_sim_v2:"+cuenta;
  const draft = key+":plano:"+modo+":"+ej.id;
  const idNota = "plano_"+ej.id;
  const leer = k => JSON.parse(localStorage.getItem(k)||"null");
  const base = ficha(ej);
  const interior = p => !["area","bloque"].includes(p.tipo);
  const lados = {"":"Sin asignar",N:"Norte",E:"Este",S:"Sur",O:"Oeste"};
  const fmt = n => Number(n.toFixed(2)).toLocaleString("es-PY");
  const clean = s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const dimensiones = p=>fmt(p.l)+" × "+fmt(p.a)+" m";
  const opciones = pares=>pares.map(([v,t])=>'<option value="'+clean(v)+'">'+clean(t)+'</option>').join("");
  const tabla = ps=>ps.map(p=>'<tr data-fila="'+p.id+'">'+[p.nombre,p.planta,dimensiones(p),lados[p.puerta]||"–",lados[p.ventana]||"–",p.foto||"–"].map((t,i)=>"<td>"+clean(i>2&&t==="Sin asignar"?"–":t)+"</td>").join("")+"</tr>").join("");
  const vacio = ()=>({piezas:[],ms:0,entregado:false});
  let st = vacio(), actual, editando=false, tiempo=performance.now(), drag=null;
  try { st = leer(draft) || vacio(); } catch { $("alerta").textContent="No se pudo recuperar el borrador."; }
  const guardada = id=>st.piezas.find(p=>p.id===id);
  const vigente = ()=>cuenta==="invitado" || sesion()===cuenta;
  function persistir() {
    try { localStorage.setItem(draft,JSON.stringify(st)); return true; }
    catch { $("alerta").textContent="No se guardó el plano. Revisá el almacenamiento del navegador."; return false; }
  }
  function medir() {
    const ahora=performance.now();
    if(tiempo!==null&&!st.entregado) st.ms+=ahora-tiempo;
    tiempo=document.hidden?null:ahora;
    const segundos=Math.floor(st.ms/1000);
    $("reloj").textContent=Math.floor(segundos/60)+":"+String(segundos%60).padStart(2,"0");
  }
  setInterval(medir,1000);
  document.addEventListener("visibilitychange",()=>{medir();persistir()});
  window.addEventListener("pagehide",()=>{medir();persistir()});
  $("modo").textContent={guia:"Con guía",practica:"Práctica",examen:"Examen"}[modo];
  $("codigo").textContent="Escuela ficticia · "+ej.escuela.cod+" · "+ej.escuela.dist;
  $("titulo").textContent=document.title=ej.titulo;
  $("datos").innerHTML=tabla(base);
  $("cuenta").textContent=(cuenta==="invitado"?"Invitado · sin acreditación. ":examen?"Volvé al aula para sincronizar tu nota. ":"Entrenamiento sin nota. ")+
    "Guardá cada elemento. Tolerancia: 1 cm. Cualquier diferencia crítica limita la nota a 79 %. El cruce RUE se informa aparte.";
  if (cuenta.startsWith("prueba:")) $("cuenta").textContent="Prueba de supervisión · sin acreditación. Volvé al aula para confirmar el examen en Firebase.";
  $("fin").textContent=examen?"Entregar examen":"Corregir plano";
  $("rue").href="../simulador/?ej="+ej.id+"&modo="+modo;
  $("rue").onclick=()=>{if(vigente())sessionStorage.setItem("rue_sim_enlace",cuenta)};
  $("ventana").innerHTML=$("puerta").innerHTML=opciones(Object.entries(lados));
  $("foto").innerHTML=opciones([["","Sin foto"],...base.filter(interior).map(p=>[p.foto,p.foto]).sort(),["F02","F02 · sin identificar"]]);
  const svg=$("plano");
  function numero(k){
    const s=$(k).value.trim().replace(",",".");
    return /^\d+(\.\d{1,2})?$/.test(s)&&Number(s)<=1000?Number(s):NaN;
  }
  function entrada(){
    const p={...actual,planta:$("planta").value,l:numero("l"),a:numero("a"),x:0,y:0};
    if(interior(actual)) Object.assign(p,{x:numero("x"),y:numero("y"),puerta:$("puerta").value,ventana:$("ventana").value,foto:$("foto").value});
    return p;
  }
  const valida = p=>p.l>0 && p.a>0 && p.x>=0 && p.y>=0;
  function aviso(m,error=false){if(error)$("info").scrollIntoView({block:"nearest"});$("info").textContent=m;$("info").classList.toggle("error",error)}
  function seleccionar(b){
    if(editando&&!confirm("¿Descartar la edición sin guardar?"))return;
    actual=b; editando=false;
    const p=guardada(b.id), amb=interior(b);
    $("pieza").textContent=b.nombre;
    $("amb").disabled=$("amb").hidden=!amb;
    $("planta").innerHTML=opciones((amb?base.filter(q=>q.tipo==="bloque"):[b]).map(q=>[q.planta,q.planta]));
    $("planta").value=p?.planta||$("planta").options[0].value;
    $("planta").disabled=!amb;
    for(const k of ["l","a","puerta","ventana","foto"]) $(k).value=p?.[k]??"";
    $("x").value=p?.x??0; $("y").value=p?.y??0;
    $("quitar").disabled=!p;
    $("guardar").textContent=p?"Actualizar":"Guardar";
    $("total").textContent=st.piezas.length+" / "+base.length;
    $("lista").replaceChildren(...base.map(q=>{
      const btn=document.createElement("button");
      btn.textContent=(guardada(q.id)?"✓ ":"")+q.nombre;
      btn.setAttribute("aria-pressed",String(q===b));btn.onclick=()=>seleccionar(q);
      return btn;
    }));
    for(const tr of $("datos").rows)tr.classList.toggle("actual",tr.dataset.fila===b.id);
    if(!st.entregado) $("guia").textContent="Arrastrá para dibujar, tocá para ubicar o ingresá medidas y posición."+(modo==="guia"?
      (amb?" Ubicá las salas en fila: sumá los largos previos para X y usá Y = 0. Verificá las aberturas y asociá la foto.":" Empezá por el contorno. El largo va en horizontal y el ancho en vertical."):"");
    if(st.entregado) $("form").querySelectorAll("input,select,button").forEach(n=>n.disabled=true);
    aviso(p?"Elemento guardado.":"Elemento pendiente.");
    pintar();
  }
function figura(p,activo,edit){
  const {x,y,l,a}=p;
  const ancho=Math.min(l,a);
  const f=Math.min(.52,ancho/6,l/(Math.max(p.nombre.length+5,12)*.78));
  const cx=l/2;
  const textoX=cx+(p.puerta==="O"?1:p.puerta==="E"?-1:0)*Math.min(.45,ancho*.13);
  function abertura(k,color){
    const lado=p[k];
    if(!lado)return "";
    const w=Math.min(.95,ancho*.27);
    const t={N:`translate(${cx},0)`,S:`translate(${cx},${a}) rotate(180)`,E:`translate(${l},${a/2}) rotate(90)`,O:`translate(0,${a/2}) rotate(-90)`}[lado];
    return `<g transform="${t}" stroke="${color}" fill="none"><line x1="${-w/2}" x2="${w/2}" stroke-width=".18"/>${k==="puerta"?`<path d="M${-w/2} 0v${w} A${w} ${w} 0 0 0 ${w/2} 0" stroke-width=".045"/>`:""}</g>`;
  }
  const sala=interior(p);
  return `<g transform="translate(${x} ${y})"><rect width="${l}" height="${a}" fill="${sala?(activo?"#9ae5d7":"#c4dfef"):"none"}" fill-opacity=".8" stroke="${activo?"#00695f":"#20425b"}" stroke-width=".095" ${edit?'stroke-dasharray=".3 .16"':""}/>
  ${abertura("puerta","#b74b00")}${abertura("ventana","#086bc1")}
  <g fill="#123046" font-size="${f}" text-anchor="middle" font-weight="600">
  <text x="${textoX}" y="${sala?a/2-f*.22:-.22}">${clean(p.nombre)} ${clean(p.foto)}</text>
  <text x="${textoX}" y="${sala?a/2+f*1.1:a+.63}">${dimensiones(p)}</text></g></g>`;
}
function lienzo(ps,planta,id="",edicion=false){
  const grupo=ps.filter(p=>p.planta===planta);
  const ref=base.find(p=>p.planta===planta&&!interior(p));
  const ancho=Math.max(ref?.l||10,...grupo.map(p=>p.x+p.l)),alto=Math.max(ref?.a||6,...grupo.map(p=>p.y+p.a));
  const w=Math.max(ancho+2,(alto+2)*1.65),h=Math.max(alto+2,w/2.3);
  const view=`-1 -1 ${w} ${h}`;
  const grid="grid"+id;
  const html=`<defs><pattern id="${grid}" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 1V0H1" fill="none" stroke="#c8dae4" stroke-width=".04"/></pattern></defs>
    <rect width="${w-1}" height="${h-1}" fill="url(#${grid})"/>
    ${grupo.sort((a,b)=>Number(interior(a))-Number(interior(b))).map(p=>figura(p,p.id===id,p.id===id&&edicion)).join("")}`;
  return {view,html};
}
function pintar(){
  const p=entrada(), ps=st.piezas.filter(q=>q.id!==p.id);
  if(valida(p))ps.push(p);
  const vista=lienzo(ps,p.planta,p.id,editando);
  if(!drag)svg.setAttribute("viewBox",vista.view);
  svg.innerHTML=vista.html;
  $("vista").textContent=p.planta;
  $("inventario").innerHTML=st.piezas.filter(q=>q.planta===p.planta).map(q=>`<p>${clean(q.nombre)} · ${dimensiones(q)} · ${fmt(q.l*q.a)} m²</p>`).join("");
}
function modificar(){
  editando=true;
  $("resultado").hidden=true;
  $("diferencias").replaceChildren();
  aviso("Edición sin guardar.");
  pintar();
}
function punto(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const ajustar=v=>Math.max(0,Math.round(v*10)/10);
  return {x:ajustar(p.x),y:ajustar(p.y)};
}
  $("form").oninput=modificar;
  svg.onpointerdown=e=>{
    if(st.entregado || !e.isPrimary)return;
    svg.setPointerCapture(e.pointerId);
    drag=punto(e);
  };
  svg.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const p=punto(e),amb=interior(actual);
    if(amb){
      $("x").value=Math.min(drag.x,p.x); $("y").value=Math.min(drag.y,p.y);
    }
    if(Math.abs(drag.x-p.x)>.1&&Math.abs(drag.y-p.y)>.1){
      $("l").value=amb?Math.abs(drag.x-p.x).toFixed(1):p.x;
      $("a").value=amb?Math.abs(drag.y-p.y).toFixed(1):p.y;
    }
    modificar();
  };
  svg.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(interior(actual)&&punto(e).x===drag.x&&punto(e).y===drag.y) {
      $("x").value=drag.x;$("y").value=drag.y;
    }
    drag=null; modificar();
  };
  svg.onpointercancel=()=>{drag=null;pintar()};
  $("form").onsubmit=e=>{
    e.preventDefault();
    const p=entrada();
    if(st.entregado)return;
    if(!valida(p))return aviso("Ingresá medidas positivas y posiciones no negativas, hasta 2 decimales.",true);
    if(interior(p)&&!st.piezas.some(q=>q.tipo==="bloque"&&q.planta===p.planta))return aviso("Guardá primero el bloque de esta planta.",true);
    st.piezas=st.piezas.filter(q=>q.id!==p.id).concat(p);
    editando=false;medir();persistir();seleccionar(actual);
    $("resultado").hidden=true;
    $("diferencias").replaceChildren();
    if(modo==="guia"){
      const problemas=evaluar(base,st.piezas).errores.filter(t=>t.startsWith(p.nombre)&&!t.includes("falta dibujarlo"));
      if(problemas.length) aviso("Guardado. "+problemas.join(" "),true);
    }
  };
  $("quitar").onclick=()=>{
    if(actual.tipo==="bloque"&&st.piezas.some(p=>interior(p)&&p.planta===actual.planta))return aviso("Quitá antes los ambientes de esta planta.",true);
    st.piezas=st.piezas.filter(p=>p.id!==actual.id);
    editando=false; persistir(); seleccionar(actual);
    $("resultado").hidden=true; $("diferencias").replaceChildren();
  };
function informacion(){
  const stRUE=leer(key+":estado3:"+modo+":"+ej.id);
  const hay=stRUE?.regs && Object.values(stRUE.regs).some(rs=>rs.length);
  const mensajes=hay?comparar(base,st.piezas,stRUE):[];
  const cruce=!hay?"Sin ficha":mensajes.length?"Diferencias":"Coincide";
  return {cruce,mensajes};
}
function lista(ms){
  return ms.length?`<ul>${ms.map(m=>`<li>${clean(m)}</li>`).join("")}</ul>`:"";
}
function verCruce({cruce,mensajes}){
  $("diferencias").innerHTML=`<h2>Comparación RUE · ${clean(cruce)}</h2>
    <p>${cruce==="Sin ficha"?"Guardá los registros RUE de esta escuela en el mismo modo y navegador.":"Control de ambientes, plantas, medidas y vínculos F01, F02 y P01. No verifica otros campos del RUE."}</p>${lista(mensajes)}`;
}
function terminado(){
  $("form").querySelectorAll("input,select,button").forEach(n=>n.disabled=true);
  $("fin").disabled=true;
  $("reset").textContent="Nuevo examen";
  $("guia").textContent="Examen entregado. Seleccioná un elemento para consultar su planta.";
  $("resultado").hidden=false;
  $("resultado").className=st.nota.cumple?"ok":"";
  $("resultado").innerHTML=`<h2>${st.nota.pct} % · ${st.nota.cumple?"Objetivo alcanzado":"Reforzar"}</h2>
    <p>${Math.round(st.ms/1000)} s de pestaña visible · ${cuenta==="invitado"?"Sin acreditación.":"Resultado local. Volvé al aula para sincronizarlo."}</p>
    <a href="../aula/#/planos">Volver al aula</a>${lista(st.nota.errores)}`;
  verCruce(st.cruce);
  $("resultado").focus();
}
function imprimir(){
  if(editando||!st.piezas.length)return aviso("Guardá los elementos antes de imprimir.",true);
  $("impresion").innerHTML=[...new Set(st.piezas.map(p=>p.planta))].map((planta,i)=>{
    const d=lienzo(st.piezas,planta,"p"+i);
    return `<section><h2>${clean(planta)} · ↑ Norte · cuadrícula 1 m</h2>
      <svg viewBox="${d.view}">${d.html}</svg><table><thead>${$("datos").closest("table").tHead.innerHTML}</thead><tbody>${tabla(st.piezas.filter(p=>p.planta===planta))}</tbody></table></section>`;
  }).join("");
  window.print();
}
  $("pdf").onclick=imprimir;
  $("cruce").onclick=()=>{
    if(editando)return aviso("Guardá primero los cambios.",true);
    verCruce(informacion()); $("diferencias").focus();
  };
  $("reset").onclick=()=>{
    if(!confirm("¿Empezar en blanco? Se conserva el historial de notas."))return;
    st=vacio(); persistir(); location.reload();
  };
  $("fin").onclick=()=>{
    if(!vigente())return $("alerta").textContent="La sesión cambió. Volvé a entrar desde el aula.";
    if(editando)return aviso("Guardá los cambios antes de evaluar.",true);
    if(!st.piezas.length)return aviso("Primero dibujá y guardá un bloque.",true);
    if(examen&&!confirm("¿Entregar los elementos guardados? Este intento se cerrará."))return;
    medir();
    const nota=evaluar(base,st.piezas);
    if(!examen){
      $("resultado").hidden=false;
      $("resultado").className=nota.cumple?"ok":"";
      $("resultado").innerHTML="<h2>Práctica · "+nota.pct+" %</h2>"+(lista(nota.errores)||"Plano correcto. Podés pasar al examen.");
      $("resultado").focus();
      return;
    }
    try {
      const res=leer(key)||{}, prev=res[idNota];
      const cruce=informacion();
      res[idNota]={version:3,mejor:Math.max(nota.pct,prev?.mejor||0),ultimo:nota.pct,intentos:(prev?.intentos||0)+1,
        fecha:new Date().toISOString(),segundos:Math.round(st.ms/1000),fallos:nota.errores.length,cruce:cruce.cruce};
      localStorage.setItem(key,JSON.stringify(res));
      Object.assign(st,{entregado:true,nota,cruce});
      persistir(); terminado();
    } catch { $("alerta").textContent="No se pudo confirmar la entrega en este navegador. Revisá el almacenamiento."; }
  };
  seleccionar(base[0]);
  if(st.entregado)terminado();
}
