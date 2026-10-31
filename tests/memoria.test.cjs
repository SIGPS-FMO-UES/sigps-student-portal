const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const PizZip=require('pizzip'),Docxtemplater=require('docxtemplater');
const memory=require('../js/memoria-documento'),demo=require('../js/procesos-ejemplos');
const template=fs.readFileSync(path.join(__dirname,'../documentos/plantillas/memoria.docx'));
const render=d=>new PizZip(memory.generate(template,d.values,d.activities,d.students,{PizZip,Docxtemplater}));
test('Memoria genera Word nativo para 1, 3 y 5 alumnos con estructura y cuadro institucional',()=>{
 for(const n of [1,3,5]){
  const d=demo.create('memoria',n),zip=render(d),xml=zip.file('word/document.xml').asText();
  for(const s of d.students){assert.ok(xml.includes(s.nombre));assert.ok(xml.includes(s.carnet));}
  for(const name of ['Introducción','Desarrollo','Distribución de horas ejecutadas','Resultados','Conclusiones','Recomendaciones','Anexos','Cuadro Resumen de la Memoria','Formulario N.º 2','Copia del Anteproyecto','Documentos de Inscripción','Cuadrícula 4×4'])assert.ok(xml.includes(name));
  assert.ok(!/\{(?:#|\/)?(?:autores|text|anexosOrden|nombreMemoria|autoresNombres|carnetsLista|horasTexto|actividadesResumen)\}/.test(xml));
  assert.match(xml,/Procedencia de fondos/);assert.match(xml,/Carta N\.º 1 · Carta de Asignación de Tutor/);assert.match(xml,/Constancia del 60 % de Materias Aprobadas/);
  assert.match(xml,/w:anchor="memoria_1"/);assert.ok(zip.file('word/media/image1.png'));
  for(let m=1;m<=22;m++){
   assert.ok(xml.includes(`w:anchor="memoria_${m}"`),`Falta enlace en el Índice: memoria_${m}`);
   assert.ok(xml.includes(`w:name="memoria_${m}"`),`Falta marcador en el cuerpo: memoria_${m}`);
  }
  for(const f of zip.file(/\.rels$/))assert.ok(!f.asText().includes('TargetMode="External"'));
  assert.match(zip.file('word/settings.xml').asText(),/w:updateFields w:val="false"/);
 }
});
test('memoria no fabrica datos vacíos, rechaza equipo incoherente y escapa contenido',()=>{
 const d=demo.create('memoria',1);d.values.introduccion='<prueba> & {titulo}';d.values.desarrollo='';d.values.tutor='';d.values.procedenciaFondos='';
 const xml=render(d).file('word/document.xml').asText();
 assert.match(xml,/&lt;prueba&gt; &amp; \{titulo\}/);
 assert.match(xml,/\[Por completar\] Indicación:/);
 d.values.cantidad='2';assert.throws(()=>render(d),/cantidad/);
 d.values.cantidad='1';d.values.entrega='2026-02-31';assert.throws(()=>render(d),/datos/);
});
test('memoria integrada en navegador genera Word sin fetch ni servidor',()=>{
 const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
 const c={Uint8Array,ArrayBuffer,Uint16Array,Uint32Array,Int32Array,DataView,TextEncoder,TextDecoder,Buffer,console,setTimeout,clearTimeout,DOMParser,XMLSerializer};vm.createContext(c);c.window=c;
 for(const f of ['vendor/pizzip.js','vendor/docxtemplater.js','procesos-data.js','areas-conocimiento.js','documentos.js','memoria-plantilla.js','memoria-documento.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),c);
 assert.deepEqual(Buffer.from(c.SIGPSMemoriaPlantilla,'base64'),template);
 const d=demo.create('memoria',5),out=c.SIGPSMemoriaDocumento.generate(template,d.values,d.activities,d.students);
 assert.match(new PizZip(out).file('word/document.xml').asText(),/ED22005/);
});
test('los anexos siguen el orden completo de MemoriaJuanV2 con formularios prellenados y Form 7 en blanco',()=>{
 const d=demo.create('memoria',1),data=memory.payload(d.values,d.students),xml=render(d).file('word/document.xml').asText();
 assert.equal(memory.annexGuide.length,16);
 assert.deepEqual(data.anexosOrden.map(a=>a.nombre),memory.annexes);
 assert.equal(data.actividadesResumen.length,3);
 assert.ok(xml.includes('Diagnóstico de necesidades y levantamiento de requerimientos'));
});
test('los anexos incluyen los diez modelos originales en orden oficial, con Form 7 en blanco y sin traslapes',()=>{
 const {DOMParser}=require('@xmldom/xmldom');
 const parse=xml=>new DOMParser().parseFromString(xml,'text/xml');
 const d=demo.create('memoria',5);
 const generatedXml=render(d).file('word/document.xml').asText();
 const generated=parse(generatedXml);
 const children=doc=>Array.from(doc.getElementsByTagName('w:body')[0].childNodes).filter(n=>n.nodeType===1);
 const text=n=>Array.from(n.getElementsByTagName('w:t')).map(t=>t.textContent).join('');
 const body=children(generated);

 const orderedTitles=[
  'Cuadro Resumen de la Memoria',
  'Carta N.º 3',
  'Carta N.º 4',
  'Carta N.º 5',
  'Carta N° 6',
  'Formulario N.º 2.',
  'Formulario N.º 3',
  'Formulario N.º 4',
  'Formulario N.º 5',
  'Formulario N.º 6',
  'Formulario Nº 7',
  'Formulario Nº 8',
  'Copia del Anteproyecto',
  'Documentos de Inscripción',
  'Evidencias de la Ejecución'
 ];
 let last=-1;
 for(const title of orderedTitles){
  const index=body.findIndex(n=>text(n).startsWith(title));
  assert.ok(index>last,`Orden inválido o faltante para: ${title}`);
  last=index;
 }

 // Formulario 7 permanece en blanco (no prellenado con nombre del equipo ni proyecto en sus celdas)
 const f7Start=body.findIndex(n=>text(n).startsWith('Formulario Nº 7'));
 const f8Start=body.findIndex(n=>text(n).startsWith('Formulario Nº 8'));
 const f7Text=body.slice(f7Start,f8Start).map(text).join('\n');
 assert.ok(!f7Text.includes(d.values.titulo),'Formulario 7 debe permanecer en blanco sin prellenar');
 assert.match(f7Text,/NOMBRE DEL ESTUDIANTE EN SERVICIO SOCIAL:/);

 assert.equal(generated.getElementsByTagName('wp:anchor').length,0);
 assert.ok(!generatedXml.includes('DEPARTAMENTO DE Departamento de'));
 assert.ok(generatedXml.includes('CARRERA: '+d.values.carrera.toLocaleUpperCase('es-SV')));
 assert.ok(generatedXml.includes('QUINIENTAS (500) HORAS'));
 assert.ok(generatedXml.includes(d.values.coordinador));
 assert.ok(generatedXml.includes(d.values.responsable));
 assert.ok(generatedXml.includes(d.values.logrosResumen));
 assert.ok(generatedXml.includes('Foto 16'));
});

test('la memoria usa el título del proyecto aunque exista un nombre antiguo diferente',()=>{
 const d=demo.create('memoria',1);
 d.values.titulo='Proyecto comunitario unificado';
 d.values.nombreMemoria='Nombre antiguo que debe ignorarse';
 const xml=render(d).file('word/document.xml').asText();
 assert.equal(memory.payload(d.values,d.students).nombreMemoria,d.values.titulo);
 assert.ok(xml.includes(d.values.titulo));
 assert.ok(!xml.includes(d.values.nombreMemoria));
 delete d.values.nombreMemoria;
 assert.doesNotThrow(()=>render(d));
});
