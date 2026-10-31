// Configuración estática local: catálogo académico y áreas de conocimiento integrados sin servidor.
window.SIGPSApiConfig = Object.freeze({
  templateMode: 'static',
  baseURL: '',
  localCatalog: window.SIGPSCatalogoLocal,
  areasConocimiento: Object.freeze([
    { codigo: '01', nombre: 'ARTE Y ARQUITECTURA' },
    { codigo: '02', nombre: 'ECONOMÍA, ADMINISTRACIÓN Y COMERCIO' },
    { codigo: '03', nombre: 'SALUD' },
    { codigo: '04', nombre: 'CIENCIAS' },
    { codigo: '05', nombre: 'AGROPECUARIA Y MEDIO AMBIENTE' },
    { codigo: '06', nombre: 'DERECHO' },
    { codigo: '07', nombre: 'HUMANIDADES' },
    { codigo: '08', nombre: 'TECNOLOGÍA' },
    { codigo: '09', nombre: 'EDUCACIÓN' },
    { codigo: '10', nombre: 'CIENCIAS SOCIALES' },
    { codigo: '11', nombre: 'NINGUNO' }
  ]),
  notice: ''
});
