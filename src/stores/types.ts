export interface storeCreateInput {
  id: string;
  storename: string;
}

export interface storeDeleteInput {
  id: string;
  nombre: string;
}

export interface storeUpdateInput extends storeDeleteInput {
  new_storename: string;
}
