<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>paleta_area</Name>
    <UserStyle>
      <Name>paleta_area</Name>
      <FeatureTypeStyle>
        <Rule>
          <Title>Área</Title>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill"><ogc:Function name="env"><ogc:Literal>layerColor</ogc:Literal><ogc:Literal>#4878cd</ogc:Literal></ogc:Function></CssParameter>
              <CssParameter name="fill-opacity">0.15</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke"><ogc:Function name="env"><ogc:Literal>layerColor</ogc:Literal><ogc:Literal>#4878cd</ogc:Literal></ogc:Function></CssParameter>
              <CssParameter name="stroke-width">1.2</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
