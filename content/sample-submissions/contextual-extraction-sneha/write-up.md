# Write-up

> Sample submission with made-up data and numbers, for showing how Ganit Quest works. It contains no working solution.

## Approach

Each page is split into blocks first. Headings are found from font size, numbering and position, then every block is placed under the nearest heading above it. Scanned pages go through text recognition before this step.

## Results

| Acceptance criterion | Sample result |
|---|---|
| 90%+ of paragraphs under the right heading | 93% |
| Columns and tables read in the right order | Yes, on 11 of 12 pages |
| Digital and scanned PDFs | Both |
| Section path and page number on each block | Yes |
| Under 10 seconds per page | 6.4 seconds |
| At most ₹1 per page | ₹0.70 |

## Known gap

Tables that continue on the next page are returned as two tables.
