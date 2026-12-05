function MessageInput({ enviarMensaje, mensaje, setMensaje, seleccionarImagen, enviando, configuracion, imagen }) {
  return <form onSubmit={enviarMensaje} className="chat-formulario">
    <label htmlFor="chat-image-input" title="Adjuntar fotografía" className="chat-adjuntar">📎</label>
    <input id="chat-image-input" type="file" accept="image/*" onChange={seleccionarImagen} disabled={enviando || configuracion.blocked} className="chat-input-archivo" />
    <input type="text" value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder={configuracion.blocked ? "Contacto bloqueado" : "Escribe un mensaje..."} className="chat-entrada" disabled={enviando || configuracion.blocked} />
    <button type="submit" disabled={(!mensaje.trim() && !imagen) || enviando || configuracion.blocked} className="chat-boton-enviar" title="Enviar mensaje">➤</button>
  </form>;
}
export default MessageInput;
