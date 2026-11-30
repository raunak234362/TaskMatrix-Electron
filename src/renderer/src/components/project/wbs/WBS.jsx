import AllWBS from './AllWBS'

const WBS = ({ id, stage, selectedStage, onStageChange }) => {
  console.log(id)

  return (
    <>
      <AllWBS id={id} stage={stage} selectedStage={selectedStage} onStageChange={onStageChange} />
    </>
  )
}

export default WBS
