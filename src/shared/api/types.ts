export interface DocumentTypeDto {
  id: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface PersonDto {
  id: number
  id_tipo_documento: number
  tipo_documento?: DocumentTypeDto | null
  numero_documento: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  nombre_completo: string
  telefono: string | null
  correo_contacto: string | null
  usuario?: { id: number; correo: string; activo: boolean } | null
}

export interface ProfileDto {
  id: number
  correo: string
  activo: boolean
  roles: ('administracion' | 'recepcion' | 'estilista' | 'cliente')[]
  persona: PersonDto | null
  id_cliente: number | null
  id_empleado: number | null
  segundo_factor_configurado: boolean
  correo_verificado: boolean
}

export interface ServiceCategoryDto {
  id: number
  nombre: string
  orden: number
  servicios_count?: number
}

/** Respuesta completa de `GET /servicios`. */
export interface ServiceCatalogDto {
  datos: ServiceDto[]
  categorias?: ServiceCategoryDto[]
}

export interface ServiceDto {
  id: number
  id_categoria?: number | null
  nombre: string
  descripcion: string | null
  imagen_url: string | null
  precio: string
  duracion_minutos: number
  activo: boolean
}

export interface PublicStylistDto {
  id: number
  nombre_completo: string
  imagen_url: string | null
  ids_servicios: number[]
}

export interface ManualDiscountDto {
  monto: string
  id_motivo_descuento: number | null
  motivo: string | null
  nota: string | null
  fecha_creacion: string
}

export interface ServiceNoteDto {
  descripcion_tratamiento: string | null
  observaciones: string | null
  fecha_creacion?: string
  fecha_actualizacion?: string
}

export interface AppointmentServiceDto {
  id: number
  id_cita?: number
  id_servicio: number
  nombre_servicio?: string | null
  id_empleado: number
  estilista?: string | null
  precio_lista: string
  monto_descuento_automatico: string
  precio_final: string
  duracion_minutos: number
  hora_inicio: string
  fecha_inicio_real?: string | null
  fecha_fin_real?: string | null
  estado_servicio: 'pendiente' | 'en_proceso' | 'realizado' | 'cancelado' | 'no_realizado'
  motivo_estado_servicio: string | null
  descuento_manual?: ManualDiscountDto | null
  nota?: ServiceNoteDto | null
}

export interface PaymentAnnulmentDto {
  id_usuario: number
  motivo: string
  fecha_creacion: string
}

export interface AppointmentPaymentDto {
  id: number
  id_metodo_pago: number
  metodo: string | null
  importe: string
  fecha_cobro: string
  referencia_pago: string | null
  anulado: boolean
  anulacion?: PaymentAnnulmentDto | null
}

export interface AppointmentDto {
  id: number
  id_cliente: number
  id_nivel?: number | null
  nivel?: { id: number; nombre: string; porcentaje_descuento: string } | null
  fecha: string
  fecha_inicio: string | null
  fecha_fin: string | null
  origen?: 'web' | 'recepcion' | 'whatsapp' | 'otro'
  estado: 'confirmada' | 'completada' | 'cancelada' | 'no_asistio'
  numero_revision?: number
  servicios: AppointmentServiceDto[]
  cobros?: AppointmentPaymentDto[]
  total_realizado?: string
  total_pagado?: string
  saldo_pendiente?: string
  cliente?: PersonDto
  historial?: {
    id?: number
    id_usuario_responsable?: number | null
    numero_revision?: number
    tipo_cambio: string
    fecha_creacion: string
    motivo: string | null
  }[]
}

export interface ClientDto {
  id: number
  id_persona?: number
  fecha_creacion?: string
  persona: PersonDto
}

export interface ScheduleDto {
  dia_semana: number
  hora_inicio: string
  hora_fin: string
}

export interface StudioClosureDto {
  id: number
  fecha: string
  hora_inicio: string | null
  hora_fin: string | null
  motivo: string
  fecha_creacion: string
}

export interface EmployeeAbsenceDto {
  id: number
  id_empleado: number
  fecha_inicio: string
  fecha_fin: string
  motivo: string
  fecha_creacion: string
}

export interface EmployeeDto {
  id: number
  activo: boolean
  admite_reservas: boolean
  imagen_url?: string | null
  cuenta: ProfileDto
  horarios: ScheduleDto[]
  servicios: ServiceDto[]
  ausencias?: EmployeeAbsenceDto[]
  entregas?: SupplyDeliveryDto[]
}

export interface AvailabilityDto {
  id_empleado: number
  nombre_completo: string
  duracion_minutos: number
  intervalos: {
    hora_inicio: string
    hora_fin: string
    fecha_inicio: string
    fecha_fin: string
  }[]
}

export interface LevelDto {
  id: number
  nombre: string
  puntos_minimos: number
  porcentaje_descuento: string
  activo: boolean
}

export interface PointMovementDto {
  id: number
  id_cliente: number
  id_cobro: number | null
  id_usuario_creador: number
  tipo: 'ganado' | 'reversion' | 'ajuste'
  puntos: number
  motivo: string | null
  fecha_creacion: string
}

export interface LoyaltyDto {
  puntos: number
  monto_por_punto: string
  nivel: LevelDto
  siguiente_nivel: {
    id: number
    nombre: string
    puntos_minimos: number
    porcentaje_descuento: string
    puntos_faltantes: number
  } | null
  servicios_realizados: number
  visitas: number
  monto_pagado: string
  movimientos: PointMovementDto[]
}

export interface DiscountReasonDto {
  id: number
  nombre: string
  activo: boolean
}

export interface NotificationChannelDto {
  id: number
  codigo: 'correo' | 'whatsapp' | 'sms'
  nombre: string
  activo: boolean
}

export interface NotificationsConfigDto {
  anticipacion_recordatorio_min: number
  canales: NotificationChannelDto[]
}

export interface StudioConfigDto {
  id: number
  anticipacion_recordatorio_min: number
  monto_por_punto: string
}

export interface PublicStudioInfoDto {
  monto_por_punto: string
  /** Máximo de servicios por cita nueva (clientes y personal). */
  max_servicios_cita: number
  /** Horas antes del inicio hasta las que un cliente puede cancelar o reprogramar (0 = sin límite). */
  horas_minimas_cambio_cita: number
  horarios: ScheduleDto[]
  niveles: LevelDto[]
}

export interface ClientPaymentDto {
  id: number
  id_cita: number
  id_metodo_pago: number
  importe: string
  fecha_cobro: string
  referencia_pago: string | null
  anulado: boolean
  anulacion?: PaymentAnnulmentDto | null
  metodo?: { id: number; codigo: string; nombre: string }
  cita?: { id: number; id_cliente?: number; fecha: string; estado: string }
}

export interface PaymentMethodDto {
  id: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface IncomeSummaryDto {
  total: string
  cantidad: number
  por_metodo: {
    id_metodo_pago: number
    nombre?: string
    total: string
    cantidad: number
  }[]
  por_fecha: { fecha: string; total: string }[]
}

export interface DashboardSummaryDto {
  citas: number
  estados: { estado: string; cantidad: number }[]
  servicios_realizados: number
  visitas: number
  ingresos: string
  saldo_pendiente?: string
  total_clientes?: number
  ingresos_por_fecha?: { fecha: string; total: string }[]
  ingresos_por_metodo?: {
    id_metodo_pago: number
    nombre: string
    total: string
    cantidad: number
  }[]
  top_servicios?: {
    id_servicio: number
    nombre: string
    cantidad: number
    total: string
  }[]
  por_estilista?: {
    id_empleado: number
    nombre: string
    servicios_realizados: number
    total: string
  }[]
  alertas_reposicion: SupplyDto[]
}

export interface InventoryCategoryDto {
  id: number
  nombre: string
}

export interface SupplyDto {
  id: number
  id_categoria: number
  nombre: string
  existencias_actuales: number
  existencias_minimas: number
  activo: boolean
  categoria?: InventoryCategoryDto
}

export interface InventoryMovementDto {
  id: number
  id_insumo: number
  id_usuario_creador: number
  tipo_movimiento: 'entrada' | 'salida' | 'devolucion' | 'ajuste'
  variacion_cantidad: number
  existencias_despues: number
  motivo: string
  fecha_creacion: string
  insumo?: { id: number; nombre: string }
}

export interface SupplyAssignmentDto {
  id_movimiento: number
  id_entrega: number
  id_empleado: number
  id_insumo: number
  cantidad_entregada: number
  fecha_entrega: string
  estado: 'en_uso' | 'agotado' | 'devuelto' | 'perdido'
  fecha_cierre: string | null
  id_movimiento_devolucion: number | null
  cantidad_devuelta?: number | null
  insumo?: SupplyDto
  empleado?: { id: number; nombre_completo: string } | null
}

export interface SupplyDeliveryDto {
  id: number
  id_empleado: number
  id_usuario_creador: number
  observacion: string | null
  fecha_creacion: string
  empleado: { id: number; nombre_completo: string }
  asignaciones: SupplyAssignmentDto[]
}
