/* Populate the institutional Word template locally, including pre-filled annexes, Formulario 2 and 4x4 evidences grid. */
(function(root){
  const documents=typeof module!=='undefined'&&module.exports?require('./documentos.js'):root.SIGPSDocuments;
  const contentKeys=['introduccion','desarrollo','resultados','conclusiones','recomendaciones'];
  const contentGuides={
    introduccion:[
      '[Por completar] Indicación: Borre este texto de orientación antes de entregar el documento final.',
      'En esta sección (máximo 2 páginas) redacte una descripción general, breve y clara de la Memoria de Servicio Social: el proyecto ejecutado, su número oficial, la institución y lugar donde se desarrolló, el período real de ejecución y las horas cumplidas.',
      'Resuma los objetivos alcanzados y explique brevemente cómo está organizado el resto del documento (Desarrollo, Resultados, Conclusiones, Recomendaciones y Anexos).'
    ],
    desarrollo:[
      '[Por completar] Indicación: Borre este texto de orientación antes de entregar el documento final.',
      'En esta sección (máximo 6 páginas) analice y explique en orden lógico las actividades ejecutadas para cumplir los objetivos del proyecto, tomando como base las actividades aprobadas en su Anteproyecto:',
      '1. Inicio del proyecto y diagnóstico inicial (reunión de inducción, normas de trabajo y estado inicial encontrado).\n2. Actividad 1 (detalle paso a paso de lo ejecutado, herramientas usadas y controles).\n3. Actividad 2 (clasificación, organización o ejecución técnica realizada).\n4. Actividad 3 (verificación, control de calidad o cierre) y actividades complementarias de apoyo.'
    ],
    resultados:[
      '[Por completar] Indicación: Borre este texto de orientación antes de entregar el documento final.',
      'En esta sección (máximo 2 páginas) presente dos apartados claros:\n- Alcances: logros concretos y medibles obtenidos durante el servicio social.\n- Obstáculos: dificultades encontradas (técnicas, operativas, de tiempo o aprendizaje) y cómo se superaron.'
    ],
    conclusiones:[
      '[Por completar] Indicación: Borre este texto de orientación antes de entregar el documento final.',
      'En esta sección (máximo 2 páginas) establezca la relación y balance entre los obstáculos enfrentados y los alcances logrados, reflexionando sobre el impacto en la institución beneficiaria y su formación profesional.'
    ],
    recomendaciones:[
      '[Por completar] Indicación: Borre este texto de orientación antes de entregar el documento final.',
      'En esta sección (máximo 2 páginas) incluya sugerencias prácticas para:\n1. La institución o unidad receptora (para superar obstáculos y mejorar procesos).\n2. Futuros estudiantes en servicio social.\n3. Factibilidad de réplica del proyecto en otras unidades o instituciones.'
    ]
  };
  const annexGuide=[
    {
      "nombre": "Cuadro resumen de la memoria",
      "instruccion": "Ficha general del proyecto y tabla institucional de 6 columnas prellenadas con los datos ingresados."
    },
    {
      "nombre": "Carta n.º 3 · Constancia del docente tutor",
      "instruccion": "Constancia prellenada con los datos del equipo, proyecto, fechas y horas para firma y sello del docente tutor."
    },
    {
      "nombre": "Carta n.º 4 · Constancia de finalización (Subunidad)",
      "instruccion": "Constancia de cumplimiento prellenada para revisión, firma y sello de coordinación de la Subunidad."
    },
    {
      "nombre": "Carta n.º 5 · Modelo de certificación",
      "instruccion": "Formato oficial de referencia emitido posteriormente por la Unidad de Proyección Social."
    },
    {
      "nombre": "Carta n.º 6 · Constancia de la institución",
      "instruccion": "Constancia prellenada para imprimir en papel membretado de la institución receptora con firma y sello."
    },
    {
      "nombre": "Formulario n.º 2 · Control de asesorías",
      "instruccion": "Encabezado prellenado con tabla en blanco para registrar fechas, horarios y firma del docente tutor."
    },
    {
      "nombre": "Formulario n.º 3 · Informe del 50 % del servicio social",
      "instruccion": "Modelo prellenado con los datos generales del proyecto para detallar actividades al cumplir el 50 %."
    },
    {
      "nombre": "Formulario n.º 4 · Informe del 100 % del servicio social",
      "instruccion": "Modelo prellenado con los datos generales para consignar todas las actividades y el total final de horas."
    },
    {
      "nombre": "Formulario n.º 5 · Ficha de supervisión y evaluación",
      "instruccion": "Modelo prellenado con el equipo participante para evaluaciones de supervisión."
    },
    {
      "nombre": "Formulario n.º 6 · Ficha de desempeño del estudiante",
      "instruccion": "Ficha con los datos del estudiante para que el responsable institucional evalúe con «X» los 16 factores."
    },
    {
      "nombre": "Formulario n.º 7 · Control de asistencia",
      "instruccion": "Cuadro diario en blanco para llenar a mano durante la ejecución del servicio social, firmado y sellado."
    },
    {
      "nombre": "Formulario n.º 8 · Formulario 3–5 para el MINED",
      "instruccion": "Ficha estadística completa con área, localidad, logros, beneficiarios, personal y presupuesto."
    },
    {
      "nombre": "Copia del anteproyecto de servicio social",
      "instruccion": "Adjunta el perfil o anteproyecto aprobado con sus firmas, sellos y cronogramas."
    },
    {
      "nombre": "Documentos de inscripción",
      "instruccion": "Reúne: Carta de asignación del tutor (Carta 1), Carta de solicitud de la institución, Hoja de inscripción (Formulario 1), Carta 2 y Constancia del 60 %."
    },
    {
      "nombre": "Evidencias de la ejecución del proyecto (cuadrícula 4×4)",
      "instruccion": "Inserta las fotografías del proyecto en la cuadrícula 4×4 (16 espacios por página)."
    },
    {
      "nombre": "Solicitudes de prórroga y respaldos (si corresponde)",
      "instruccion": "Adjunta solicitudes de prórroga aprobadas u otros respaldos si existieran; de lo contrario, retira esta hoja."
    }
  ];
  const annexes=annexGuide.map(item=>item.nombre);
  const annexIntro="Reúne los anexos en este orden. Los modelos incluidos ya traen prellenados los datos generales del proyecto y equipo; completa las tablas de avance, gestiona firmas y sellos en tinta azul y escanea todo en un único PDF legible.";
  const supportingGuidance="Al final de este documento se incluyen un modelo prellenado de Formulario N.º 2 (Control de Asesorías) y una cuadrícula 4×4 lista para colocar tus fotografías de evidencia antes de las prórrogas, si aplica.";
  const clean=x=>String(x??'').trim(),value=x=>clean(x)||'[Por completar]';
  const contentParagraphs=(key,text)=>{
    const raw=clean(text);
    if(raw)return raw.split(/\r?\n/).filter(line=>line.trim()).map(line=>({text:line.trim()}));
    const guide=contentGuides[key];
    if(guide)return guide.flatMap(p=>p.split(/\r?\n/).filter(line=>line.trim()).map(line=>({text:line.trim()})));
    return [{text:'[Por completar]'}];
  };
  const paragraphs=x=>value(x).split(/\r?\n/).filter(x=>x.trim()).map(text=>({text:text.trim()}));
  const date=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')?new Intl.DateTimeFormat('es-SV',{dateStyle:'long',timeZone:'UTC'}).format(new Date(x+'T12:00:00Z')):'[Por completar]';
  function hoursWords(raw){
    const n=Number(raw);
    const exact={100:'CIEN',200:'DOSCIENTAS',250:'DOSCIENTAS CINCUENTA',300:'TRESCIENTAS',400:'CUATROCIENTAS',500:'QUINIENTAS',600:'SEISCIENTAS',700:'SETECIENTAS',800:'OCHOCIENTAS',900:'NOVECIENTAS',1000:'MIL'};
    if(exact[n])return exact[n];
    return clean(raw)||'QUINIENTAS';
  }
  function payload(v,students=[]){
    const issues=documents.errors('memoria',v,[],students);
    if(Object.keys(issues).length)throw new Error('Revisa los datos de la memoria antes de generar el Word.');
    if(!students.length||students.length!==Number(v.cantidad))throw new Error('La cantidad de alumnos no coincide con el equipo.');
    const data=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,value(x)]));
    for(const key of ['area','seccion','tutor','beneficiarios','objetivo','institucion','direccionInstitucion','procedenciaFondos','responsable','telefonoInstitucion','lugar','coordinador','codigo']){
      data[key]=value(v[key]);
    }
    data.nombreMemoria=value(v.titulo);
    data.autores=students.map(s=>({nombre:clean(s.nombre),carnet:clean(s.carnet)}));
    data.autoresNombres=data.autores.map(a=>a.nombre).join(', ')||'[Por completar]';
    data.carnetsLista=data.autores.map(a=>a.carnet.toUpperCase()).join(', ')||'[Por completar]';
    data.correosLista=data.autores.map(a=>a.carnet?a.carnet.toLowerCase()+'@ues.edu.sv':'').filter(Boolean).join(', ')||'[Por completar]';
    const rawHours=clean(v.horas)||clean(v.catalogoAcademico?.horas)||'500';
    data.horas=rawHours;
    data.horasMitad=String(Math.round(Number(rawHours)/2)||250);
    data.horasTexto=hoursWords(rawHours);
    const parsedActs=clean(v.actividadesEjecutadas).split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map((line,idx)=>{
      const parts=line.split('|');
      return {
        numero:String(idx+1),
        actividad:clean(parts[0])||line,
        horas:clean(parts[1])||'—'
      };
    });
    data.actividadesResumen=parsedActs.length?parsedActs:[
      {numero:'1',actividad:'[Por completar: actividad principal 1]',horas:'—'},
      {numero:'2',actividad:'[Por completar: actividad principal 2]',horas:'—'},
      {numero:'3',actividad:'[Por completar: actividad principal 3]',horas:'—'}
    ];
    data.seccionLinea=clean(v.seccion)?'\nSección: '+clean(v.seccion):'';
    const deptClean=clean(v.departamento).replace(/^departamento\s+de\s+/i,'').trim();
    data.departamentoEncabezado=deptClean?'DEPARTAMENTO DE '+deptClean.toLocaleUpperCase('es-SV'):'DEPARTAMENTO DE _________________________';
    data.carreraEncabezado=clean(v.carrera)?'CARRERA: '+clean(v.carrera).toLocaleUpperCase('es-SV'):'';
    for(const key of contentKeys)data[key]=contentParagraphs(key,v[key]);
    data.resultadosResumen=value(v.logrosResumen||v.resultados);
    data.recursosResumen=`Humanos: ${value(v.humanos)}\nMateriales: ${value(v.materiales)}\nFinancieros: ${value(v.financieros)}`;
    for(const key of ['inicio','fin','entrega'])data[key]=date(v[key]);
    // Campos de informes (Form 3-5) y MINED (Form 8) con respaldos seguros
    data.dificultades=clean(v.dificultades)||'Ninguna';
    data.cumplimiento=clean(v.cumplimiento)||'Los objetivos se cumplen según el plan de trabajo';
    data.observaciones=clean(v.observaciones)||'Ninguna';
    data.avanceSupervision=clean(v.avanceSupervision)||'25% / 50% / 75% / 100% (completar según visita)';
    data.anioCalificacion=clean(v.anioCalificacion)||(clean(v.fin).slice(0,4)||String(new Date().getFullYear()));
    data.region=clean(v.region)||'[Por completar]';
    data.departamentoLocalidad=clean(v.departamentoLocalidad)||'[Por completar]';
    data.municipio=clean(v.municipio)||'[Por completar]';
    for(const k of ['docentesM','docentesF','adminM','adminF','otrosM','otrosF'])data[k]=clean(v[k])||'0';
    for(const k of ['gobNac','gobInt','empNac','empInt','propInst','propEst'])data[k]=clean(v[k])||'$0.00';
    data.anexos=paragraphs(v.anexos);
    data.anexosOrden=annexGuide.map((item,i)=>({numero:i+1,...item}));
    for(const [i,item] of annexGuide.entries()){data['anexo'+(i+1)+'Nombre']=item.nombre;data['anexo'+(i+1)+'Instruccion']=item.instruccion;}
    data.anexosIndicaciones=annexIntro;
    data.respaldosIndicaciones=supportingGuidance;
    return data;
  }
  function generate(template,values,activities,students,dependencies){
    const PizZip=dependencies?.PizZip||root.PizZip,Docxtemplater=dependencies?.Docxtemplater||root.docxtemplater;
    if(typeof PizZip!=='function'||typeof Docxtemplater!=='function')throw new Error('No se pudo cargar el generador de Word. Vuelve a intentarlo.');
    const doc=new Docxtemplater(new PizZip(template),{paragraphLoop:true,linebreaks:true,nullGetter(part){throw new Error('Falta la variable de plantilla: '+part.value);}});
    doc.render(payload(values,students));
    return doc.getZip().generate({type:'uint8array',compression:'DEFLATE'});
  }
  const api={generate,payload,annexes,annexGuide,annexIntro,supportingGuidance,contentKeys,contentGuides};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SIGPSMemoriaDocumento=api;
})(typeof window==='undefined'?globalThis:window);
