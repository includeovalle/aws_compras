export interface UpsertProductInput {
  nombre: string;
  barcode: string;
  tipo_presentacion: string;
}

export interface RegisterProduct {
  barcode: string;
  cantidad: string;
  fecha: string;
  id: string;
  lugar: string;
  nombre: string;
  precio: string;
  presentacion: string;
}
