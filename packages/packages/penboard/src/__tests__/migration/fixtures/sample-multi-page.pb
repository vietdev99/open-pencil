{
  "version": "1.0",
  "name": "Multi-Page App",
  "pages": [
    {
      "id": "page-home",
      "name": "Home",
      "type": "screen",
      "context": "Landing page",
      "children": [
        {"id": "f1", "type": "frame", "name": "Home Frame", "x": 0, "y": 0, "width": 375, "height": 812, "children": [
          {"id": "btn-1", "type": "rectangle", "name": "Login Button", "x": 20, "y": 700, "width": 335, "height": 44,
           "dataBinding": {"entityId": "entity-users", "fieldMappings": [{"fieldId": "field-name", "slotKey": "content"}]}}
        ]}
      ]
    },
    {
      "id": "page-erd",
      "name": "Data Model",
      "type": "erd",
      "children": []
    }
  ],
  "connections": [
    {"id": "conn-1", "sourceElementId": "btn-1", "sourcePageId": "page-home", "targetPageId": "page-erd", "triggerEvent": "click", "transitionType": "push", "label": "View Data"}
  ],
  "dataEntities": [
    {"id": "entity-users", "name": "Users", "fields": [
      {"id": "field-name", "name": "Name", "type": "text", "required": true},
      {"id": "field-email", "name": "Email", "type": "email", "required": true}
    ], "rows": [
      {"id": "row-1", "values": {"field-name": "Alice", "field-email": "alice@example.com"}}
    ]}
  ],
  "variables": {"$primary": {"type": "color", "value": "#3B82F6"}},
  "themes": {"Color": ["Light", "Dark"]},
  "children": []
}
