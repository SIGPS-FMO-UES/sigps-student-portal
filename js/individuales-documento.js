/* Generador y validador individual de formularios y cartas oficiales (offline/static). */
(function (root) {
  const clean = x => String(x ?? '').trim();
  const formatDate = x => /^\d{4}-\d{2}-\d{2}$/.test(clean(x))
    ? new Intl.DateTimeFormat('es-SV', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(clean(x) + 'T12:00:00Z'))
    : '';

  function hoursWords(raw) {
    const n = Number(raw);
    const exact = {
      100: 'CIEN', 200: 'DOSCIENTAS', 250: 'DOSCIENTAS CINCUENTA',
      300: 'TRESCIENTAS', 400: 'CUATROCIENTAS', 500: 'QUINIENTAS',
      600: 'SEISCIENTAS', 700: 'SETECIENTAS', 800: 'OCHOCIENTAS',
      900: 'NOVECIENTAS', 1000: 'MIL'
    };
    return exact[n] || clean(raw) || 'QUINIENTAS';
  }

  const FIELD_DEFS = {
    seccion: ['Sección académica', 'text', false, 'Ej. Ingeniería de Sistemas'],
    codigo: ['Código de carrera', 'text', false, 'Ej. I50515-1998'],
    nombreProyecto: ['Nombre del proyecto o plan de trabajo', 'text', true, 'Ej. Desarrollo de módulo de inventario...'],
    institucion: ['Institución receptora', 'text', true, 'Ej. Unidad de Salud de San Miguel'],
    direccionInstitucion: ['Dirección de la institución', 'text', true, 'Ej. Final Av. Roosevelt, San Miguel'],
    telefonoInstitucion: ['Teléfono de la institución', 'tel', false, 'Ej. 2661-0000'],
    responsable: ['Responsable institucional', 'text', true, 'Nombre y cargo del responsable'],
    tutor: ['Docente tutor', 'text', true, 'Nombre completo del docente tutor'],
    coordinador: ['Coordinador/a de Subunidad', 'text', true, 'Nombre completo del coordinador/a'],
    inicio: ['Fecha de inicio', 'date', true, ''],
    fin: ['Fecha de finalización', 'date', true, ''],
    entrega: ['Fecha de emisión / entrega', 'date', true, ''],
    lugar: ['Lugar de emisión', 'text', true, 'San Miguel'],
    horas: ['Total de horas', 'number', true, '500'],
    costoProyecto: ['Costos estimados', 'text', true, 'Ej. $150.00'],
    financiamiento: ['Financiamiento', 'text', true, 'Propio / Institucional / Privado'],
    dificultades: ['Dificultades encontradas', 'textarea', false, 'Ninguna (o describe las principales)'],
    cumplimiento: ['Cumplimiento de objetivos y metas', 'textarea', false, 'Los objetivos se cumplen según el plan de trabajo'],
    observaciones: ['Observaciones', 'textarea', false, 'Ninguna'],
    avanceSupervision: ['Avance evaluado (%)', 'text', true, 'Ej. Cien por ciento (100 %)'],
    area: ['Área de conocimiento', 'select', true, ''],
    anioCalificacion: ['Año de calificación', 'number', true, '2026'],
    region: ['Región', 'text', true, 'Oriental'],
    departamentoLocalidad: ['Departamento (localidad)', 'text', true, 'San Miguel'],
    municipio: ['Municipio', 'text', true, 'San Miguel'],
    objetivo: ['Objetivo general del proyecto', 'textarea', true, ''],
    resultadosResumen: ['Logros alcanzados', 'textarea', true, ''],
    beneficiarios: ['Población beneficiada (nombre y número)', 'textarea', true, 'Ej. 120 estudiantes y personal administrativo'],
    docentesM: ['Docentes (Masculino)', 'number', false, '0'],
    docentesF: ['Docentes (Femenino)', 'number', false, '0'],
    adminM: ['Personal admin. (Masculino)', 'number', false, '0'],
    adminF: ['Personal admin. (Femenino)', 'number', false, '0'],
    otrosM: ['Otro personal (Masculino)', 'number', false, '0'],
    otrosF: ['Otro personal (Femenino)', 'number', false, '0'],
    gobNac: ['Gobierno Nacional ($)', 'text', false, '$0.00'],
    gobInt: ['Gobierno Internacional ($)', 'text', false, '$0.00'],
    empNac: ['Empresa Privada Nacional ($)', 'text', false, '$0.00'],
    empInt: ['Empresa Privada Internacional ($)', 'text', false, '$0.00'],
    propInst: ['Propios de la Institución ($)', 'text', false, '$0.00'],
    propEst: ['Propios del Estudiante ($)', 'text', false, '$0.00']
  };

  // Explicit list of fillable individual documents.
  // Formulario 6, Formulario 7 (asistencia diaria), Carta 5 y Evidencias 4x4 se descargan únicamente en blanco.
  const FORMS = {
    carta1: {
      id: 'carta1',
      code: 'Carta N.º 1',
      title: 'Asignación de Docente Tutor',
      filename: 'carta-1-asignacion-tutor.docx',
      blankFile: 'documentos/individuales/carta_1_asignacion_tutor.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['seccion', 'nombreProyecto', 'institucion', 'tutor', 'coordinador', 'entrega']
    },
    carta2: {
      id: 'carta2',
      code: 'Carta N.º 2',
      title: 'Aprobación del Plan de Trabajo',
      filename: 'carta-2-aprobacion-plan.docx',
      blankFile: 'documentos/individuales/carta_2_aprobacion_plan.docx',
      supportsTeam: false,
      needsAcademic: true,
      fieldKeys: ['nombreProyecto', 'institucion', 'inicio', 'fin', 'horas', 'costoProyecto', 'financiamiento', 'entrega']
    },
    f2: {
      id: 'f2',
      code: 'Formulario N.º 2',
      title: 'Control de Asesorías',
      filename: 'formulario-2-asesorias.docx',
      blankFile: 'documentos/individuales/formulario_2_asesorias.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['codigo', 'nombreProyecto', 'inicio', 'institucion', 'direccionInstitucion', 'telefonoInstitucion', 'responsable', 'tutor']
    },
    f3: {
      id: 'f3',
      code: 'Formulario N.º 3',
      title: 'Informe del 50 %',
      filename: 'formulario-3-informe-50.docx',
      blankFile: 'documentos/individuales/formulario_3_informe_50.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['codigo', 'nombreProyecto', 'inicio', 'institucion', 'direccionInstitucion', 'telefonoInstitucion', 'responsable', 'tutor', 'coordinador', 'dificultades', 'cumplimiento', 'observaciones', 'entrega']
    },
    f4: {
      id: 'f4',
      code: 'Formulario N.º 4',
      title: 'Informe del 100 %',
      filename: 'formulario-4-informe-100.docx',
      blankFile: 'documentos/individuales/formulario_4_informe_100.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['codigo', 'nombreProyecto', 'inicio', 'institucion', 'direccionInstitucion', 'telefonoInstitucion', 'responsable', 'tutor', 'coordinador', 'dificultades', 'cumplimiento', 'observaciones', 'entrega']
    },
    f5: {
      id: 'f5',
      code: 'Formulario N.º 5',
      title: 'Ficha de Supervisión y Evaluación',
      filename: 'formulario-5-supervision.docx',
      blankFile: 'documentos/individuales/formulario_5_supervision.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['nombreProyecto', 'institucion', 'direccionInstitucion', 'tutor', 'responsable', 'avanceSupervision', 'observaciones']
    },
    f8: {
      id: 'f8',
      code: 'Formulario N.º 8',
      title: 'Formulario 3–5 para el MINED',
      filename: 'formulario-8-mined.docx',
      blankFile: 'documentos/individuales/formulario_8_mined.docx',
      supportsTeam: false,
      needsAcademic: false,
      fieldKeys: [
        'anioCalificacion', 'area', 'nombreProyecto', 'region', 'departamentoLocalidad', 'municipio',
        'inicio', 'fin', 'objetivo', 'resultadosResumen', 'beneficiarios',
        'docentesM', 'docentesF', 'adminM', 'adminF', 'otrosM', 'otrosF',
        'gobNac', 'gobInt', 'empNac', 'empInt', 'propInst', 'propEst'
      ]
    },
    carta3: {
      id: 'carta3',
      code: 'Carta N.º 3',
      title: 'Constancia del Docente Tutor',
      filename: 'carta-3-docente-tutor.docx',
      blankFile: 'documentos/individuales/carta_3_docente_tutor.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['nombreProyecto', 'institucion', 'horas', 'inicio', 'fin', 'tutor', 'coordinador', 'lugar', 'entrega']
    },
    carta4: {
      id: 'carta4',
      code: 'Carta N.º 4',
      title: 'Constancia de Finalización (Subunidad)',
      filename: 'carta-4-finalizacion-subunidad.docx',
      blankFile: 'documentos/individuales/carta_4_finalizacion_subunidad.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['nombreProyecto', 'horas', 'inicio', 'fin', 'coordinador', 'entrega']
    },
    carta5: {
      id: 'carta5',
      code: 'Carta N.º 5',
      title: 'Modelo de Certificación',
      filename: 'carta-5-certificacion.docx',
      blankFile: 'documentos/individuales/carta_5_certificacion.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['nombreProyecto', 'horas', 'inicio', 'fin', 'entrega']
    },
    carta6: {
      id: 'carta6',
      code: 'Carta N.º 6',
      title: 'Constancia de la Institución',
      filename: 'carta-6-constancia-institucion.docx',
      blankFile: 'documentos/individuales/carta_6_constancia_institucion.docx',
      supportsTeam: true,
      needsAcademic: true,
      fieldKeys: ['seccion', 'nombreProyecto', 'institucion', 'responsable', 'horas', 'inicio', 'fin', 'lugar', 'entrega']
    }
  };

  function fieldsFor(id) {
    const form = FORMS[id];
    if (!form) return [];
    return form.fieldKeys.map(key => [key, ...FIELD_DEFS[key]]);
  }

  function validate(id, values = {}, students = []) {
    const form = FORMS[id];
    if (!form) return { form: 'Formulario no disponible para llenado automático.' };
    const errs = {};

    if (form.needsAcademic) {
      if (!clean(values.departamento)) errs.id_departamento = 'Selecciona un departamento.';
      if (!clean(values.carrera)) errs.id_carrera = 'Selecciona una carrera.';
    }

    if (form.needsAcademic || form.supportsTeam) {
      const list = Array.isArray(students) ? students : [];
      if (!list.length) {
        errs.nombre = 'Agrega al menos un estudiante.';
      } else {
        const seen = new Set();
        list.forEach((s, idx) => {
          const n = clean(s?.nombre), c = clean(s?.carnet).toUpperCase();
          if (!n) errs[`student_${idx}_nombre`] = `Falta el nombre del estudiante ${idx + 1}.`;
          if (!c) errs[`student_${idx}_carnet`] = `Falta el carné del estudiante ${idx + 1}.`;
          else if (seen.has(c)) errs[`student_${idx}_carnet`] = `El carné ${c} está repetido.`;
          else seen.add(c);
        });
      }
    }

    for (const [key, label, , required] of fieldsFor(id)) {
      if (required && !clean(values[key])) {
        errs[key] = `Completa: ${label}.`;
      }
    }

    if (clean(values.inicio) && clean(values.fin) && clean(values.fin) < clean(values.inicio)) {
      errs.fin = 'La fecha de finalización no puede ser anterior a la de inicio.';
    }

    if (clean(values.horas) && (Number(values.horas) <= 0 || !Number.isFinite(Number(values.horas)))) {
      errs.horas = 'Ingresa un total de horas válido.';
    }

    return errs;
  }

  function payload(id, values = {}, students = []) {
    const errs = validate(id, values, students);
    if (Object.keys(errs).length) {
      throw new Error(Object.values(errs)[0]);
    }
    const list = (Array.isArray(students) ? students : []).map(s => ({
      nombre: clean(s.nombre),
      carnet: clean(s.carnet).toUpperCase(),
      carrera: clean(values.carrera)
    }));
    const rawHours = clean(values.horas) || '500';
    const sec = clean(values.seccion);
    const title = clean(values.nombreProyecto);
    const deptClean = clean(values.departamento).replace(/^departamento\s+de\s+/i, '').trim();
    const departamentoEncabezado = deptClean
      ? 'DEPARTAMENTO DE ' + deptClean.toLocaleUpperCase('es-SV')
      : 'DEPARTAMENTO DE _________________________';
    const carreraEncabezado = clean(values.carrera)
      ? 'CARRERA: ' + clean(values.carrera).toLocaleUpperCase('es-SV')
      : '';

    return {
      departamento: clean(values.departamento) || 'Ingeniería y Arquitectura',
      departamentoEncabezado,
      carreraEncabezado,
      carrera: clean(values.carrera) || '',
      codigo: clean(values.codigo) || clean(values.catalogoAcademico?.codigo) || '—',
      seccion: sec,
      seccionLinea: sec ? '\nSección: ' + sec : '',
      seccionSufijo: sec ? ' · Sección ' + sec : '',
      autores: list,
      autoresNombres: list.map(a => a.nombre).join(', '),
      carnetsLista: list.map(a => a.carnet).join(', '),
      nombreProyecto: title,
      nombreMemoria: title,
      institucion: clean(values.institucion),
      direccionInstitucion: clean(values.direccionInstitucion) || 'San Miguel',
      telefonoInstitucion: clean(values.telefonoInstitucion) || '—',
      responsable: clean(values.responsable),
      tutor: clean(values.tutor),
      coordinador: clean(values.coordinador),
      inicio: formatDate(values.inicio),
      fin: formatDate(values.fin),
      entrega: formatDate(values.entrega),
      lugar: clean(values.lugar) || 'Ciudad Universitaria de Oriente, San Miguel',
      horas: rawHours,
      horasTexto: hoursWords(rawHours),
      costoProyecto: clean(values.costoProyecto) || '$0.00',
      financiamiento: clean(values.financiamiento) || 'Propio del estudiante',
      dificultades: clean(values.dificultades) || 'Ninguna',
      cumplimiento: clean(values.cumplimiento) || 'Los objetivos se cumplen según el plan de trabajo',
      observaciones: clean(values.observaciones) || 'Ninguna',
      avanceSupervision: clean(values.avanceSupervision) || '100 %',
      area: clean(values.area),
      anioCalificacion: clean(values.anioCalificacion) || String(new Date().getFullYear()),
      region: clean(values.region) || 'Oriental',
      departamentoLocalidad: clean(values.departamentoLocalidad) || 'San Miguel',
      municipio: clean(values.municipio) || 'San Miguel',
      objetivo: clean(values.objetivo),
      resultadosResumen: clean(values.resultadosResumen),
      beneficiarios: clean(values.beneficiarios),
      docentesM: clean(values.docentesM) || '0',
      docentesF: clean(values.docentesF) || '0',
      adminM: clean(values.adminM) || '0',
      adminF: clean(values.adminF) || '0',
      otrosM: clean(values.otrosM) || '0',
      otrosF: clean(values.otrosF) || '0',
      gobNac: clean(values.gobNac) || '$0.00',
      gobInt: clean(values.gobInt) || '$0.00',
      empNac: clean(values.empNac) || '$0.00',
      empInt: clean(values.empInt) || '$0.00',
      propInst: clean(values.propInst) || '$0.00',
      propEst: clean(values.propEst) || '$0.00'
    };
  }

  function generate(id, templateBytes, values, students, deps) {
    const PizZip = deps?.PizZip || root.PizZip;
    const Docxtemplater = deps?.Docxtemplater || root.docxtemplater;
    if (typeof PizZip !== 'function' || typeof Docxtemplater !== 'function') {
      throw new Error('No se pudo cargar el motor de Word.');
    }
    const data = payload(id, values, students);
    const doc = new Docxtemplater(new PizZip(templateBytes), {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter(part) {
        throw new Error('Falta variable de plantilla: ' + part.value);
      }
    });
    doc.render(data);
    return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' });
  }

  function demo(id) {
    return {
      values: {
        id_departamento: '3',
        id_carrera: 'I10515',
        departamento: 'Ingeniería y Arquitectura',
        carrera: 'Ingeniería de Sistemas Informáticos',
        codigo: 'I10515-1998',
        seccion: 'Ingeniería de Sistemas',
        nombreProyecto: 'Sistema web de gestión y control bibliotecario para la Casa de la Cultura de San Miguel',
        institucion: 'Casa de la Cultura de San Miguel',
        direccionInstitucion: '4.ª Calle Oriente N.º 204, San Miguel',
        telefonoInstitucion: '2661-3480',
        responsable: 'Lic. Carlos Eduardo Mendoza',
        tutor: 'Ing. Roberto Antonio Flores',
        coordinador: 'Ing. Sofía Alejandra Martínez',
        inicio: '2026-03-02',
        fin: '2026-07-31',
        entrega: '2026-08-15',
        lugar: 'San Miguel',
        horas: '500',
        costoProyecto: '$120.00',
        financiamiento: 'Propio del estudiante',
        dificultades: 'Ninguna',
        cumplimiento: 'Se cumplieron al 100 % las metas y actividades del plan aprobado.',
        observaciones: 'Desempeño puntual y satisfactorio.',
        avanceSupervision: 'Cien por ciento (100 %)',
        area: 'Tecnología de la Información y Comunicación',
        anioCalificacion: '2026',
        region: 'Oriental',
        departamentoLocalidad: 'San Miguel',
        municipio: 'San Miguel',
        objetivo: 'Implementar un sistema digital de préstamo y catálogo bibliográfico para agilizar la atención a usuarios.',
        resultadosResumen: 'Catálogo de 3,200 ejemplares digitalizado y reducción del tiempo de registro en un 70 %.',
        beneficiarios: '450 estudiantes y lectores mensuales de la comunidad de San Miguel.',
        docentesM: '1', docentesF: '1', adminM: '2', adminF: '3', otrosM: '0', otrosF: '0',
        gobNac: '$0.00', gobInt: '$0.00', empNac: '$0.00', empInt: '$0.00', propInst: '$50.00', propEst: '$120.00'
      },
      students: FORMS[id]?.supportsTeam
        ? [
            { nombre: 'Juan Carlos Sandoval Gómez', carnet: 'SG21015' },
            { nombre: 'María Elena Sorto Pérez', carnet: 'SP21042' }
          ]
        : [{ nombre: 'Juan Carlos Sandoval Gómez', carnet: 'SG21015' }]
    };
  }

  const api = { FORMS, fieldsFor, validate, payload, generate, demo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SIGPSIndividualesDocumento = api;
})(typeof window === 'undefined' ? globalThis : window);
