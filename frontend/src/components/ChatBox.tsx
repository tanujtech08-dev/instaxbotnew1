

export default function ChatBox() {
  return (
    <div className="p-4 border rounded shadow-sm bg-white">
      <h3 className="font-semibold text-gray-800 mb-2">Live Chat</h3>
      <div className="h-64 overflow-y-auto bg-gray-50 border p-2 mb-2">
        {/* Chat messages would go here */}
        <p className="text-gray-400 text-sm italic">Chat messages will appear here.</p>
      </div>
      <div className="flex gap-2">
        <input 
          type="text" 
          placeholder="Type a message..." 
          className="flex-1 border p-2 rounded text-sm"
        />
        <button className="bg-indigo-600 text-white px-4 py-2 rounded text-sm">Send</button>
      </div>
    </div>
  );
}
