{
  "version": "1.0",
  "name": "Component Test",
  "children": [
    {
      "id": "comp-def",
      "type": "frame",
      "name": "Button Component",
      "x": 0, "y": 0, "width": 200, "height": 50,
      "reusable": true,
      "arguments": [
        {"id": "arg-label", "name": "label", "type": "text", "defaultValue": "Click Me"},
        {"id": "arg-color", "name": "color", "type": "color", "defaultValue": "#3B82F6"}
      ],
      "argumentBindings": {
        "arg-label": [{"targetNodeId": "text-inner", "targetProperty": "content"}]
      },
      "children": [
        {"id": "text-inner", "type": "text", "name": "Label", "content": "Click Me", "x": 10, "y": 15}
      ]
    },
    {
      "id": "ref-1",
      "type": "ref",
      "name": "Button Instance",
      "referenceId": "comp-def",
      "x": 300, "y": 0,
      "argumentValues": {"arg-label": "Submit", "arg-color": "#EF4444"}
    }
  ]
}
