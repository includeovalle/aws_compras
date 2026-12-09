//import { Router } from 'express'
//import { projectRoot } from '../utils.js';
//import path from "path";
//
//export const visionGeneralRouter = Router()
//
//visionGeneralRouter.get('/', (req, res) => {
//  const { user } = req.session
//  if (!user) {
//    res.status(403).redirect('/')
//  } else {
//    res.status(200).sendFile(path.join(projectRoot, "frontend", "dist", "registrar-productos", "index.html"))
//  }
//})
//
//// Disallow all other methods
// visionGeneralRouter.all('/', (req, res) => {
//   res.status(405).send('Method Not Allowed')
// })
